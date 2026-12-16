/**
 * Generación de la transición (RF-09) y previsualización (RF-10).
 * Técnica: ajuste de tempo sin cambiar el tono (WSOLA), entrada y salida en
 * límites de frase, e intercambio de graves con EQ y filtro.
 * Adaptado del motor de mezcla del prototipo Live Console del equipo.
 * En la versión final la transición se genera en el worker de mezcla (pyrubberband).
 */
import type { Analysis, AudioData } from './types';
import { tempoMatch } from './recommend';

export function timeStretch(src: Float32Array, rate: number): Float32Array {
  if (Math.abs(rate - 1) < 0.001) return src;
  const N = 1024, H = N / 2, S = 256;
  const len = src.length;
  const outLen = Math.floor(len / rate);
  const out = new Float32Array(outLen + N);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  let prev = 0;
  for (let o = 0, k = 0; o < outLen; o += H, k++) {
    const ideal = Math.round(o * rate);
    let best = ideal;
    if (k > 0) {
      const target = prev + H;
      let bs = -Infinity;
      const score = (p: number) => {
        let c = 0, e = 1e-9;
        for (let i = 0; i < H; i += 4) {
          const v = src[p + i] || 0;
          c += v * (src[target + i] || 0);
          e += v * v;
        }
        return c / Math.sqrt(e);
      };
      for (let d = -S; d <= S; d += 8) {
        const p = ideal + d;
        if (p < 0 || p + N >= len) continue;
        const v = score(p);
        if (v > bs) { bs = v; best = p; }
      }
      const c0 = best;
      for (let p = c0 - 7; p <= c0 + 7; p++) {
        if (p < 0 || p + N >= len) continue;
        const v = score(p);
        if (v > bs) { bs = v; best = p; }
      }
    }
    for (let i = 0; i < N; i++) {
      const w = k === 0 && i < H ? 1 : win[i];
      out[o + i] += (src[best + i] || 0) * w;
    }
    prev = best;
  }
  return out.subarray(0, outLen);
}

export type Curve = [number, number][];
export interface DeckAutomation { vol: Curve; low: Curve; mid: Curve; high: Curve; hp: Curve }

export interface TransitionPlan {
  beats: number;
  sync: boolean;
  rate: number;
  /** Segundo de la pista A donde empieza la reproducción de la previa. */
  aFrom: number;
  /** Segundo de la pista A donde empieza la transición (límite de frase). */
  aMixOut: number;
  /** Segundo de la pista B (original) donde entra la canción. */
  bMixIn: number;
  preRoll: number;
  duration: number;
  postRoll: number;
  total: number;
  technique: string;
  a: DeckAutomation;
  b: DeckAutomation;
}

const barPos = (an: Analysis, bar: number) => an.first + (bar * 4 * 60) / an.bpm;

export function planTransition(a: Analysis, b: Analysis, beats = 16): TransitionPlan {
  const tm = tempoMatch(a.bpm, b.bpm);
  const sync = tm.sync;
  const usedBeats = sync ? beats : 8;
  const need = Math.ceil(usedBeats / 4) + 1;
  const aMixOut = barPos(a, Math.max(0, Math.min(a.outro, a.nbars - need)));
  const bMixIn = barPos(b, Math.max(0, b.introEnd - usedBeats / 4));
  const duration = (usedBeats * 60) / a.bpm;
  const preRoll = Math.min(8, aMixOut);
  const postRoll = 8;
  const flat = (v: number): Curve => [[0, v], [1, v]];
  const A: DeckAutomation = sync
    ? { vol: [[0, 1], [0.5, 1], [0.75, 0.7], [1, 0]], low: [[0, 0], [0.48, 0], [0.52, -32], [1, -32]], mid: [[0, 0], [0.5, -3], [1, -14]], high: flat(0), hp: [[0, 10], [0.55, 10], [1, 900]] }
    : { vol: [[0, 1], [0.6, 0.8], [1, 0]], low: flat(0), mid: flat(0), high: flat(0), hp: [[0, 10], [1, 2500]] };
  const B: DeckAutomation = sync
    ? { vol: [[0, 0], [0.25, 0.7], [0.5, 1], [1, 1]], low: [[0, -32], [0.48, -32], [0.52, 0], [1, 0]], mid: [[0, -9], [0.5, -5], [0.75, 0], [1, 0]], high: [[0, -6], [0.5, 0], [1, 0]], hp: flat(10) }
    : { vol: [[0, 0], [0.75, 0], [1, 1]], low: flat(0), mid: flat(0), high: flat(0), hp: flat(10) };
  return {
    beats: usedBeats, sync, rate: sync ? tm.rate : 1, aFrom: aMixOut - preRoll, aMixOut, bMixIn,
    preRoll, duration, postRoll, total: preRoll + duration + postRoll,
    technique: sync
      ? `Sincronización de tempo (${tm.diffPct >= 0 ? '+' : ''}${tm.diffPct.toFixed(1)} %) e intercambio de graves en ${usedBeats} tiempos`
      : 'Salida con filtro sin sincronizar: la diferencia de tempo supera el 8 %',
    a: A, b: B,
  };
}

export function curveValue(pts: Curve, x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [p0, v0] = pts[i - 1];
    const [p1, v1] = pts[i];
    if (x <= p1) return v0 + ((v1 - v0) * (x - p0)) / (p1 - p0 || 1);
  }
  return pts[pts.length - 1][1];
}

/** Renderiza la previa de la transición en un OfflineAudioContext. */
export async function renderTransition(aAudio: AudioData, bAudio: AudioData, plan: TransitionPlan): Promise<AudioBuffer> {
  const sr = aAudio.sr;
  const ctx = new OfflineAudioContext(1, Math.ceil(plan.total * sr), sr);
  const sliceA = aAudio.mono.subarray(Math.floor(plan.aFrom * sr), Math.min(aAudio.mono.length, Math.ceil((plan.aFrom + plan.total) * sr)));
  const bLenOrig = Math.ceil((plan.duration + plan.postRoll) * plan.rate * bAudio.sr) + bAudio.sr;
  const sliceB = timeStretch(bAudio.mono.subarray(Math.floor(plan.bMixIn * bAudio.sr), Math.min(bAudio.mono.length, Math.floor(plan.bMixIn * bAudio.sr) + bLenOrig)), plan.rate);
  const buf = (data: Float32Array, rate: number) => {
    const b = ctx.createBuffer(1, Math.max(1, data.length), rate);
    b.copyToChannel(data.slice(), 0);
    return b;
  };
  const chain = (auto: DeckAutomation, t0: number) => {
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 200;
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.7;
    const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 4000;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 10;
    const gain = ctx.createGain();
    low.connect(mid); mid.connect(high); high.connect(hp); hp.connect(gain); gain.connect(ctx.destination);
    const params: [AudioParam, Curve][] = [[gain.gain, auto.vol], [low.gain, auto.low], [mid.gain, auto.mid], [high.gain, auto.high], [hp.frequency, auto.hp]];
    for (const [p, pts] of params) {
      p.setValueAtTime(pts[0][1], 0);
      p.setValueAtTime(pts[0][1], t0);
      for (const [x, v] of pts.slice(1)) p.linearRampToValueAtTime(v, t0 + x * plan.duration);
    }
    return low;
  };
  const t0 = plan.preRoll;
  const srcA = ctx.createBufferSource(); srcA.buffer = buf(sliceA, sr); srcA.connect(chain(plan.a, t0)); srcA.start(0);
  const srcB = ctx.createBufferSource(); srcB.buffer = buf(sliceB, bAudio.sr); srcB.connect(chain(plan.b, t0)); srcB.start(t0);
  return ctx.startRendering();
}
