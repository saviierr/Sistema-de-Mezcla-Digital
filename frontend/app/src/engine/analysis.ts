/**
 * Análisis musical en el navegador: pulsos y BPM, tonalidad (Camelot), energía,
 * estructura por compases, forma de onda y huella espectral.
 *
 * Los algoritmos de pulsos, tonalidad y forma de onda provienen del prototipo
 * Live Console del equipo. En la arquitectura final este análisis se ejecuta en
 * el worker Lambda de análisis con librosa y Essentia; aquí sirve para demostrar
 * el flujo completo sin backend.
 */
import type { Analysis, KeyInfo, Segment } from './types';

export const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const CAM_MINOR = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];
const CAM_MAJOR = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];

export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    const wr = Math.cos(a);
    const wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const p = i + k;
        const q = p + len / 2;
        const vr = re[q] * cr - im[q] * ci;
        const vi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - vr; im[q] = im[p] - vi;
        re[p] += vr; im[p] += vi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

export function detectBeats(x: Float32Array, sr: number): { bpm: number; first: number } {
  const hop = Math.round(sr * 0.008);
  const fr = sr / hop;
  const N = Math.floor(x.length / hop);
  const env = new Float32Array(N);
  let lp = 0, prevL = 0, prevH = 0;
  const a = 1 - Math.exp((-2 * Math.PI * 150) / sr);
  for (let f = 0; f < N; f++) {
    let lo = 0, hi = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) {
      lp += a * (x[i] - lp);
      lo += lp * lp;
      const h = x[i] - lp;
      hi += h * h;
    }
    lo = Math.sqrt(lo / hop);
    hi = Math.sqrt(hi / hop);
    env[f] = Math.max(0, lo - prevL) * 2 + Math.max(0, hi - prevH) * 0.5;
    prevL = lo; prevH = hi;
  }
  const from = Math.floor(N * 0.1);
  const to = Math.min(N, from + Math.floor(fr * 90));
  const ac = (lag: number) => {
    const L = Math.floor(lag);
    const w = lag - L;
    let s = 0;
    for (let i = from; i < to - L - 1; i++) s += env[i] * (env[i + L] * (1 - w) + env[i + L + 1] * w);
    return s;
  };
  let best = 0, bpm0 = 120;
  for (let b = 75; b <= 175; b += 0.5) {
    const lag = (fr * 60) / b;
    const pref = Math.exp(-0.5 * Math.pow(Math.log2(b / 122) / 0.7, 2));
    const v = (ac(lag) + 0.6 * ac(lag * 2) + 0.4 * ac(lag * 4)) * pref;
    if (v > best) { best = v; bpm0 = b; }
  }
  let fit = { s: -1, bpm: bpm0 };
  for (let b = bpm0 - 1.2; b <= bpm0 + 1.2; b += 0.02) {
    const P = (fr * 60) / b;
    const bins = Math.round(P);
    const acc = new Float32Array(bins);
    for (let i = 0; i < N; i++) {
      if (env[i] > 0) acc[Math.floor(((i % P) / P) * bins) % bins] += env[i];
    }
    for (let q = 0; q < bins; q++) {
      const v = acc[q] + 0.5 * (acc[(q + 1) % bins] + acc[(q + bins - 1) % bins]);
      if (v > fit.s) fit = { s: v, bpm: b };
    }
  }
  let bpm = Math.round(fit.bpm * 10) / 10;
  if (Math.abs(bpm - Math.round(bpm)) <= 0.15) bpm = Math.round(bpm);
  const P = 60 / bpm;
  const Pf = fr * P;
  let bs = -1, ph = 0;
  for (let q = 0; q < Pf; q += 0.25) {
    let v = 0;
    for (let t = q; t < N - 1; t += Pf) {
      const i = Math.floor(t);
      v += env[i] + (i > 0 ? env[i - 1] * 0.3 : 0) + env[i + 1] * 0.3;
    }
    if (v > bs) { bs = v; ph = q; }
  }
  let first = (ph / fr) % P;
  if (first > P - 0.05) first = 0;
  return { bpm, first };
}

export function detectKey(x: Float32Array, sr: number): KeyInfo {
  const N = 8192;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const chroma = new Float64Array(12);
  const frames = Math.min(160, Math.floor(x.length / N));
  for (let f = 0; f < frames; f++) {
    const off = Math.floor(((x.length - N) * f) / Math.max(1, frames - 1));
    for (let i = 0; i < N; i++) {
      re[i] = x[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      im[i] = 0;
    }
    fft(re, im);
    const mag = (i: number) => Math.hypot(re[i], im[i]);
    for (let k = Math.ceil((100 * N) / sr); k < Math.floor((2000 * N) / sr); k++) {
      const m = mag(k);
      if (m < mag(k - 1) || m < mag(k + 1) || m < 0.5) continue;
      const a = mag(k - 1), c = mag(k + 1);
      const d = (0.5 * (a - c)) / (a - 2 * m + c || 1);
      const midi = 69 + 12 * Math.log2(((k + d) * sr) / N / 440);
      const pc = ((Math.round(midi) % 12) + 12) % 12;
      chroma[pc] += Math.sqrt(m);
    }
  }
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const corr = (a: number[], b: number[]) => {
    const ma = a.reduce((s, v) => s + v, 0) / 12;
    const mb = b.reduce((s, v) => s + v, 0) / 12;
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < 12; i++) {
      num += (a[i] - ma) * (b[i] - mb);
      da += (a[i] - ma) ** 2;
      db += (b[i] - mb) ** 2;
    }
    return num / Math.sqrt(da * db || 1);
  };
  let best = { r: -9, root: 0, minor: false };
  for (let root = 0; root < 12; root++) {
    const rot = Array.from({ length: 12 }, (_, i) => chroma[(i + root) % 12]);
    for (const [prof, minor] of [[MAJ, false], [MIN, true]] as const) {
      const r = corr(rot, prof);
      if (r > best.r) best = { r, root, minor };
    }
  }
  return {
    root: best.root,
    minor: best.minor,
    name: NOTES[best.root] + (best.minor ? 'm' : ''),
    cam: (best.minor ? CAM_MINOR : CAM_MAJOR)[best.root] + (best.minor ? 'A' : 'B'),
  };
}

/** Huella espectral: media y desviación de 20 bandas logarítmicas + brillo y flujo. */
export function spectralFingerprint(x: Float32Array, sr: number): number[] {
  const N = 2048;
  const bands = 20;
  const edges = Array.from({ length: bands + 1 }, (_, i) => 60 * Math.pow(8000 / 60, i / bands));
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const frames = Math.min(120, Math.floor(x.length / N));
  const rows: number[][] = [];
  let prev: number[] | null = null;
  let flux = 0, centroid = 0;
  for (let f = 0; f < frames; f++) {
    const off = Math.floor(((x.length - N) * f) / Math.max(1, frames - 1));
    for (let i = 0; i < N; i++) {
      re[i] = x[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      im[i] = 0;
    }
    fft(re, im);
    const row = new Array(bands).fill(0);
    let num = 0, den = 0;
    for (let k = 1; k < N / 2; k++) {
      const hzk = (k * sr) / N;
      const m = Math.hypot(re[k], im[k]);
      num += hzk * m; den += m;
      for (let b = 0; b < bands; b++) {
        if (hzk >= edges[b] && hzk < edges[b + 1]) { row[b] += m * m; break; }
      }
    }
    const logRow = row.map((v) => Math.log10(v + 1e-6));
    if (prev) flux += logRow.reduce((s, v, i) => s + Math.max(0, v - prev![i]), 0);
    prev = logRow;
    centroid += den ? num / den : 0;
    rows.push(logRow);
  }
  const mean = Array.from({ length: bands }, (_, b) => rows.reduce((s, r) => s + r[b], 0) / Math.max(1, rows.length));
  const std = Array.from({ length: bands }, (_, b) => Math.sqrt(rows.reduce((s, r) => s + (r[b] - mean[b]) ** 2, 0) / Math.max(1, rows.length)));
  return [...mean, ...std, centroid / Math.max(1, frames) / 1000, flux / Math.max(1, frames)];
}

function buildSegments(bars: number[], introEnd: number, outro: number, barLen: number, first: number): Segment[] {
  const nb = bars.length;
  const labels: Segment['label'][] = bars.map((_, i) => (i < introEnd ? 'Intro' : i >= outro ? 'Outro' : 'Cuerpo'));
  const middle = bars.slice(introEnd, outro);
  if (middle.length) {
    const sorted = [...middle].sort((a, b) => a - b);
    const p80 = sorted[Math.floor(sorted.length * 0.8)];
    for (let i = introEnd; i < outro; i++) if (bars[i] >= p80 * 0.97) labels[i] = 'Pico';
  }
  // Agrupar en bloques de 4 compases (frases) para evitar segmentos muy cortos.
  for (let i = introEnd; i < outro; i += 4) {
    const block = labels.slice(i, Math.min(outro, i + 4));
    const peak = block.filter((l) => l === 'Pico').length >= 2;
    for (let j = i; j < Math.min(outro, i + 4); j++) labels[j] = peak ? 'Pico' : 'Cuerpo';
  }
  const segs: Segment[] = [];
  for (let i = 0; i < nb; i++) {
    const t0 = first + i * barLen;
    const last = segs[segs.length - 1];
    if (last && last.label === labels[i]) last.end = t0 + barLen;
    else segs.push({ label: labels[i], start: i === 0 ? 0 : t0, end: t0 + barLen });
  }
  return segs;
}

export function analyze(x: Float32Array, sr: number): Analysis {
  if (x.length < sr * 8) throw new Error('El audio dura menos de 8 segundos; no se puede analizar.');
  const { bpm, first } = detectBeats(x, sr);
  const key = detectKey(x, sr);
  const P = 60 / bpm;
  const wps = 100;
  const W = Math.floor((x.length / sr) * wps);
  const wave = new Float32Array(W * 3);
  const a1 = 1 - Math.exp((-2 * Math.PI * 180) / sr);
  const a2 = 1 - Math.exp((-2 * Math.PI * 2500) / sr);
  let l1 = 0, l2 = 0;
  for (let c = 0; c < W; c++) {
    const s = Math.floor((c * sr) / wps);
    const e = Math.floor(((c + 1) * sr) / wps);
    let lo = 0, mi = 0, hi = 0;
    for (let i = s; i < e; i++) {
      l1 += a1 * (x[i] - l1);
      l2 += a2 * (x[i] - l2);
      lo = Math.max(lo, Math.abs(l1));
      mi = Math.max(mi, Math.abs(l2 - l1));
      hi = Math.max(hi, Math.abs(x[i] - l2));
    }
    wave[c * 3] = lo; wave[c * 3 + 1] = mi; wave[c * 3 + 2] = hi;
  }
  const barLen = 4 * P;
  const nb = Math.max(1, Math.floor((x.length / sr - first) / barLen));
  const bars: number[] = [];
  let total = 0, cnt = 0;
  for (let b = 0; b < nb; b++) {
    const s = Math.floor((first + b * barLen) * sr);
    const e = Math.min(x.length, Math.floor((first + (b + 1) * barLen) * sr));
    let q = 0;
    for (let i = s; i < e; i++) q += x[i] * x[i];
    bars.push(Math.sqrt(q / Math.max(1, e - s)));
    total += q; cnt += e - s;
  }
  const sorted = [...bars].sort((p, q) => p - q);
  const hiRef = sorted[Math.floor(nb * 0.75)] || 1;
  let introEnd = 0;
  while (introEnd < nb - 1 && bars[introEnd] < hiRef * 0.7) introEnd++;
  let outro = nb;
  while (outro > 1 && bars[outro - 1] < hiRef * 0.7) outro--;
  if (introEnd > nb * 0.4) introEnd = 0;
  introEnd = Math.round(introEnd / 4) * 4;
  outro = Math.round(outro / 4) * 4;
  if (outro < nb * 0.5 || outro > nb - 4) outro = Math.max(0, Math.floor((nb - 8) / 4) * 4);
  const rms = Math.sqrt(total / Math.max(1, cnt));
  let hiSum = 0, allSum = 0;
  for (let c = 0; c < W; c++) {
    hiSum += wave[c * 3 + 2];
    allSum += wave[c * 3] + wave[c * 3 + 1] + wave[c * 3 + 2];
  }
  const bright = hiSum / (allSum || 1);
  // Estimación heurística (prototipo): combina tempo, brillo y nivel RMS.
  const energy = Math.max(1, Math.min(10, Math.round((bpm - 112) * 0.45 + bright * 10 + (rms - 0.1) * 20 + 1)));
  return {
    bpm, first, key, wave, wps, bars, nbars: nb, introEnd, outro, energy,
    duration: x.length / sr,
    segments: buildSegments(bars, introEnd, outro, barLen, first),
    fingerprint: spectralFingerprint(x, sr),
  };
}
