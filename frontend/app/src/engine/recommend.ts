/**
 * Recomendación explicada de la siguiente canción (RF-07, RF-12).
 *
 * Variante "reglas": tempo, relación tonal en la rueda Camelot y cambio de energía.
 * Variante "reglas + similitud": añade la similitud de audio entre canciones.
 * En el prototipo la similitud usa la huella espectral local; en la versión final,
 * el embedding de Amazon Nova Multimodal Embeddings (mismo cálculo de coseno).
 */
import type { Track } from './types';

export type Variant = 'reglas' | 'reglas_ia';

export interface KeyRelation { score: number; text: string; compatible: boolean }

export function camelotRelation(a: string, b: string): KeyRelation {
  const na = parseInt(a, 10), nb = parseInt(b, 10);
  const la = a.slice(-1), lb = b.slice(-1);
  const dist = Math.min((na - nb + 12) % 12, (nb - na + 12) % 12);
  if (dist === 0 && la === lb) return { score: 1, text: 'misma tonalidad', compatible: true };
  if (dist === 0) return { score: 0.9, text: 'relativa mayor/menor', compatible: true };
  if (dist === 1 && la === lb) return { score: 0.85, text: 'vecina en la rueda', compatible: true };
  if (dist === 2 && la === lb) return { score: 0.5, text: 'a dos pasos en la rueda', compatible: true };
  if (dist === 1) return { score: 0.4, text: 'diagonal en la rueda', compatible: false };
  return { score: 0.1, text: 'choque armónico', compatible: false };
}

export interface TempoMatch { rate: number; diffPct: number; sync: boolean }

/** Ajuste de tempo necesario para que la entrante siga el pulso de la saliente. */
export function tempoMatch(masterBpm: number, bpm: number): TempoMatch {
  let best = { rate: masterBpm / bpm, mult: 1 };
  for (const m of [2, 0.5]) {
    const rate = masterBpm / (bpm * m);
    if (Math.abs(rate - 1) < Math.abs(best.rate - 1)) best = { rate, mult: m };
  }
  const diffPct = (best.rate - 1) * 100;
  return { rate: best.rate, diffPct, sync: Math.abs(diffPct) <= 8 };
}

export const WEIGHTS: Record<Variant, { tempo: number; tonalidad: number; energia: number; similitud: number }> = {
  reglas: { tempo: 40, tonalidad: 40, energia: 20, similitud: 0 },
  reglas_ia: { tempo: 30, tonalidad: 30, energia: 15, similitud: 25 },
};

export interface Recommendation {
  track: Track;
  score: number;
  parts: { tempo: number; tonalidad: number; energia: number; similitud: number };
  tempo: TempoMatch;
  key: KeyRelation;
  energyDelta: number;
  similarity: number | null;
  excluded: boolean;
  reasons: string[];
  explanation: string;
}

const cosine = (a: number[], b: number[]) => {
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return d / Math.sqrt(na * nb || 1);
};

/**
 * Similitud de audio entre la canción actual y cada candidata, en [0, 1].
 * Las huellas se estandarizan con la media y la desviación de la biblioteca
 * para que la similitud refleje diferencias relativas entre canciones.
 */
export function similarityMap(current: Track, library: Track[]): Map<string, number> {
  const withFp = library.filter((t) => t.analysis?.fingerprint?.length);
  const out = new Map<string, number>();
  if (!current.analysis || withFp.length < 2) return out;
  const dim = current.analysis.fingerprint.length;
  const mean = new Array(dim).fill(0);
  const std = new Array(dim).fill(0);
  for (const t of withFp) t.analysis!.fingerprint.forEach((v, i) => (mean[i] += v / withFp.length));
  for (const t of withFp) t.analysis!.fingerprint.forEach((v, i) => (std[i] += (v - mean[i]) ** 2 / withFp.length));
  const z = (fp: number[]) => fp.map((v, i) => (v - mean[i]) / (Math.sqrt(std[i]) || 1));
  const zc = z(current.analysis.fingerprint);
  for (const t of withFp) {
    if (t.id === current.id) continue;
    out.set(t.id, Math.max(0, Math.min(1, (cosine(zc, z(t.analysis!.fingerprint)) + 1) / 2)));
  }
  return out;
}

const pct = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')} %`;

export function energyText(delta: number): string {
  if (delta === 0) return 'la energía se mantiene';
  if (delta > 0 && delta <= 1) return 'la energía sube levemente';
  if (delta > 1) return `la energía sube ${delta} puntos`;
  if (delta >= -1) return 'la energía baja levemente';
  return `la energía baja ${-delta} puntos`;
}

export function similarityText(s: number): string {
  if (s >= 0.75) return 'el sonido es muy parecido';
  if (s >= 0.55) return 'el sonido es parecido';
  if (s >= 0.4) return 'el sonido es algo distinto';
  return 'el sonido es muy distinto';
}

export function recommend(current: Track, library: Track[], variant: Variant): Recommendation[] {
  const a = current.analysis;
  if (!a) return [];
  const w = WEIGHTS[variant];
  const sims = variant === 'reglas_ia' ? similarityMap(current, library) : new Map<string, number>();
  return library
    .filter((t) => t.id !== current.id && t.status === 'completado' && t.analysis)
    .map((t) => {
      const b = t.analysis!;
      const tm = tempoMatch(a.bpm, b.bpm);
      const key = camelotRelation(a.key.cam, b.key.cam);
      const energyDelta = b.energy - a.energy;
      const tempoScore = tm.sync ? 1 - (Math.abs(tm.diffPct) / 8) * 0.7 : 0;
      const energyScore = Math.max(0, 1 - Math.abs(energyDelta - 0.5) / 4.5);
      const sim = sims.get(t.id) ?? null;
      const parts = {
        tempo: tempoScore * w.tempo,
        tonalidad: key.score * w.tonalidad,
        energia: energyScore * w.energia,
        similitud: sim != null ? sim * w.similitud : 0,
      };
      const score = parts.tempo + parts.tonalidad + parts.energia + parts.similitud;
      const excluded = !tm.sync || !key.compatible;
      const reasons = [
        `BPM ${a.bpm} → ${b.bpm} (${pct(tm.diffPct)})`,
        `${a.key.cam} → ${b.key.cam}, ${key.text}`,
        `Energía ${a.energy} → ${b.energy}`,
      ];
      if (sim != null) reasons.push(`Similitud ${sim.toFixed(2).replace('.', ',')}`);
      const tempoPart = tm.sync
        ? `el tempo solo necesita un ajuste de ${pct(tm.diffPct)}`
        : `el tempo difiere ${pct(tm.diffPct)} y no se puede sincronizar sin deformar el audio`;
      const simPart = sim != null ? `, y ${similarityText(sim)} (similitud ${sim.toFixed(2).replace('.', ',')})` : '';
      const explanation = `${excluded ? 'No se recomienda' : 'Se recomienda'} porque ${tempoPart}, la tonalidad ${a.key.cam} → ${b.key.cam} es ${key.text} y ${energyText(energyDelta)}${simPart}.`;
      return { track: t, score, parts, tempo: tm, key, energyDelta, similarity: sim, excluded, reasons, explanation };
    })
    .sort((x, y) => Number(x.excluded) - Number(y.excluded) || y.score - x.score);
}

/** Comparación del laboratorio: cuántas canciones comparten el top N de ambas variantes. */
export function topOverlap(a: Recommendation[], b: Recommendation[], n = 3): number {
  const ids = new Set(a.filter((r) => !r.excluded).slice(0, n).map((r) => r.track.id));
  return b.filter((r) => !r.excluded).slice(0, n).filter((r) => ids.has(r.track.id)).length;
}
