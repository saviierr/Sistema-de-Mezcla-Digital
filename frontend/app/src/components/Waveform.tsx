import { useEffect, useRef } from 'react';
import type { Analysis } from '../engine/types';

interface Props {
  analysis: Analysis;
  height?: number;
  /** Rango visible en segundos. */
  from?: number;
  to?: number;
  color?: string;
  /** Posición de reproducción en segundos (línea vertical). */
  playhead?: number | null;
  /** Marcas verticales adicionales en segundos. */
  marks?: { t: number; color: string }[];
  showBeats?: boolean;
  segments?: boolean;
  label?: string;
}

const SEG_COLORS: Record<string, string> = { Intro: '#3b82f6', Cuerpo: '#38bdf8', Pico: '#f43f5e', Outro: '#3b82f6' };

/** Forma de onda en 3 bandas dibujada en canvas a partir del análisis real de la canción. */
export function Waveform({ analysis, height = 96, from = 0, to, color, playhead = null, marks = [], showBeats = false, segments = false, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const end = to ?? analysis.duration;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(cv.clientWidth * dpr));
      const h = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const g = cv.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, w, h);
      const { wave, wps } = analysis;
      const cols = wave.length / 3;
      const segH = segments ? 6 * dpr : 0;
      const mid = (h - segH) / 2;
      let peak = 1e-6;
      for (let i = 0; i < wave.length; i++) peak = Math.max(peak, wave[i]);
      const span = end - from;
      const bands = color ? [color, color, color] : ['#8b5cf6', '#2dd4bf', '#eceef3'];
      for (let x = 0; x < w; x++) {
        const t0 = from + (x / w) * span;
        const c = Math.floor(t0 * wps);
        if (c < 0 || c >= cols) continue;
        const lo = wave[c * 3] / peak, mi = wave[c * 3 + 1] / peak, hi = wave[c * 3 + 2] / peak;
        const tot = Math.min(1, (lo + mi + hi) * 0.75);
        g.fillStyle = bands[0]; g.globalAlpha = color ? 0.9 : 0.85;
        g.fillRect(x, mid - tot * mid * 0.95, 1, tot * mid * 1.9);
        if (!color) {
          g.fillStyle = bands[1]; g.globalAlpha = 0.9;
          const m2 = Math.min(1, (mi + hi) * 0.7);
          g.fillRect(x, mid - m2 * mid * 0.7, 1, m2 * mid * 1.4);
          g.fillStyle = bands[2]; g.globalAlpha = 0.8;
          const h3 = Math.min(1, hi * 0.9);
          g.fillRect(x, mid - h3 * mid * 0.4, 1, h3 * mid * 0.8);
        }
      }
      g.globalAlpha = 1;
      if (showBeats) {
        const P = 60 / analysis.bpm;
        g.fillStyle = 'rgba(236,238,243,0.10)';
        const k0 = Math.ceil((from - analysis.first) / P);
        for (let k = k0; analysis.first + k * P < end; k++) {
          const x = ((analysis.first + k * P - from) / span) * w;
          g.fillStyle = k % 4 === 0 ? 'rgba(236,238,243,0.28)' : 'rgba(236,238,243,0.08)';
          g.fillRect(Math.round(x), 0, 1, h - segH);
        }
      }
      if (segments) {
        for (const s of analysis.segments) {
          const x0 = ((s.start - from) / span) * w, x1 = ((s.end - from) / span) * w;
          g.fillStyle = SEG_COLORS[s.label];
          g.globalAlpha = s.label === 'Pico' ? 0.9 : 0.55;
          g.fillRect(x0 + 1, h - segH, Math.max(1, x1 - x0 - 2), segH);
        }
        g.globalAlpha = 1;
      }
      for (const m of marks) {
        const x = ((m.t - from) / span) * w;
        g.fillStyle = m.color; g.fillRect(Math.round(x) - dpr, 0, 2 * dpr, h);
      }
      if (playhead != null) {
        const x = ((playhead - from) / span) * w;
        g.fillStyle = '#eceef3'; g.fillRect(Math.round(x) - dpr, 0, 2 * dpr, h);
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(cv);
    return () => ro.disconnect();
  }, [analysis, from, end, color, playhead, marks, showBeats, segments]);
  return <canvas ref={ref} className="waveform" style={{ height }} role="img" aria-label={label ?? 'Forma de onda'} />;
}
