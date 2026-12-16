/**
 * Pistas de demostración sintetizadas en el navegador (sin derechos de autor).
 * Adaptado del prototipo Live Console del equipo: se mantiene la síntesis y se
 * elimina el stem de voz separado, que solo servía para el karaoke (fuera del alcance).
 */
import type { AudioData } from './types';

export const DEMO_SR = 32000;

export interface DemoSpec {
  id: string;
  title: string;
  genre: string;
  bpm: number;
  root: number;
  minor: boolean;
  drive: number;
  seed: number;
}

export const DEMOS: DemoSpec[] = [
  { id: 'd1', title: 'Noche en el Valle', genre: 'House', bpm: 122, root: 9, minor: true, drive: 0.72, seed: 3 },
  { id: 'd2', title: 'Pulso Sur', genre: 'Tech House', bpm: 124, root: 4, minor: true, drive: 0.84, seed: 7 },
  { id: 'd3', title: 'Luces de Neón', genre: 'Dance Pop', bpm: 126, root: 0, minor: false, drive: 0.9, seed: 11 },
  { id: 'd4', title: 'Marea Baja', genre: 'Deep House', bpm: 118, root: 2, minor: true, drive: 0.48, seed: 5 },
  { id: 'd5', title: 'Última Ronda', genre: 'House', bpm: 125, root: 7, minor: false, drive: 0.96, seed: 13 },
  { id: 'd6', title: 'Calle Bolívar', genre: 'Nu Disco', bpm: 120, root: 11, minor: true, drive: 0.6, seed: 17 },
  { id: 'd7', title: 'Faro Azul', genre: 'Melodic House', bpm: 122, root: 0, minor: true, drive: 0.66, seed: 23 },
  { id: 'd8', title: 'Horizonte Abierto', genre: 'Progressive', bpm: 124, root: 11, minor: true, drive: 0.78, seed: 29 },
];

export function synthDemo(d: DemoSpec, bars = 48): AudioData {
  const SR = DEMO_SR;
  const beat = 60 / d.bpm;
  const dur = bars * 4 * beat + 0.4;
  const n = Math.ceil(dur * SR);
  const out = new Float32Array(n);
  let s = d.seed * 9301 + 49297;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  const add = (t: number, len: number, fn: (x: number, r: number) => number) => {
    const a = Math.round(t * SR);
    const L = Math.round(len * SR);
    for (let i = 0; i < L && a + i < n; i++) out[a + i] += fn(i / SR, i / L);
  };
  const scale = d.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const prog = d.minor ? [0, 5, 3, 0] : [0, 3, 4, 0];
  const triad = (deg: number) => [0, 2, 4].map((k) => {
    const i = deg + k;
    return scale[i % 7] + 12 * Math.floor(i / 7);
  });
  const motif = Array.from({ length: 8 }, () => [0, 2, 4, 2, 1, 4, 7, 0][Math.floor(rnd() * 8)]);

  for (let bar = 0; bar < bars; bar++) {
    // 0-7 intro · 8-15 verso · 16-31 pico · 32-39 puente · 40-47 outro
    const sec = bar < 8 ? 'intro' : bar < 16 ? 'verso' : bar < 32 ? 'pico' : bar < 40 ? 'puente' : 'outro';
    const t0 = bar * 4 * beat;
    const deg = prog[bar % 4];
    const full = sec === 'pico';
    const edge = sec === 'intro' || sec === 'outro';
    for (let b = 0; b < 4; b++) {
      const t = t0 + b * beat;
      const kg = (edge ? 0.55 : full ? 0.95 : 0.75) * (b === 0 ? 1.08 : 1);
      if (sec !== 'puente' || bar >= 38) {
        add(t, 0.28, (x) => kg * Math.sin(2 * Math.PI * (48 * x + (95 / 32) * (1 - Math.exp(-32 * x)))) * Math.exp(-11 * x));
      }
      if (!edge && (b === 1 || b === 3)) {
        let p = 0;
        add(t, 0.18, (x) => {
          const w = rnd() * 2 - 1;
          const h = w - p;
          p = w;
          return 0.17 * d.drive * h * Math.exp(-22 * x);
        });
      }
      {
        let p = 0;
        add(t + beat / 2, 0.06, (x) => {
          const w = rnd() * 2 - 1;
          const h = w - p;
          p = w;
          return (edge ? 0.07 : 0.12) * h * Math.exp(-60 * x);
        });
      }
      if (!edge && sec !== 'puente') {
        const f = hz(36 + d.root + scale[deg]);
        add(t + beat / 2, beat * 0.42, (x, r) => (full ? 0.3 : 0.22) * (Math.sin(2 * Math.PI * f * x) + 0.3 * Math.sin(4 * Math.PI * f * x)) * Math.min(1, x * 200) * (1 - r * r));
      }
    }
    const padG = edge ? 0.025 : full ? 0.045 : sec === 'puente' ? 0.06 : 0.038;
    for (const semi of triad(deg)) {
      const f = hz(60 + d.root + semi);
      add(t0, 4 * beat, (x, r) => padG * (Math.sin(2 * Math.PI * f * x) + 0.35 * Math.sin(2 * Math.PI * f * 2.003 * x) + 0.15 * Math.sin(2 * Math.PI * f * 3 * x)) * Math.min(1, x * 8) * Math.min(1, (1 - r) * 10));
    }
    if (sec === 'verso' || sec === 'pico' || sec === 'puente') {
      for (let e = 0; e < 8; e++) {
        if ((e + bar) % 3 === 2) continue;
        const idx = deg + motif[(e + (bar % 2) * 3) % 8];
        const semi = scale[idx % 7] + 12 * Math.floor(idx / 7);
        const f = hz(72 + d.root + semi);
        add(t0 + (e * beat) / 2, beat * 0.46, (x, r) => {
          const v = f * x + (0.012 * Math.sin(2 * Math.PI * 5.5 * x) * f) / 5.5;
          return (full ? 0.08 : 0.06) * (Math.sin(2 * Math.PI * v) + 0.5 * Math.sin(4 * Math.PI * v) + 0.25 * Math.sin(6 * Math.PI * v)) * Math.min(1, x * 60) * (1 - r * r);
        });
      }
    }
  }
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * 0.95) * 0.85;
  return { mono: out, sr: SR };
}
