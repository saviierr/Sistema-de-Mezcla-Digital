import { describe, expect, it } from 'vitest';
import { analyze } from '../analysis';
import { DEMOS, synthDemo } from '../demo';
import { camelotRelation, recommend, tempoMatch, topOverlap } from '../recommend';
import { planTransition } from '../mixer';
import type { Track } from '../types';

describe('Rueda Camelot', () => {
  it('reconoce tonalidades vecinas y choques', () => {
    expect(camelotRelation('8A', '8A').text).toBe('misma tonalidad');
    expect(camelotRelation('8A', '9A').compatible).toBe(true);
    expect(camelotRelation('8A', '8B').text).toBe('relativa mayor/menor');
    expect(camelotRelation('12A', '1A').text).toBe('vecina en la rueda');
    expect(camelotRelation('8A', '3B').compatible).toBe(false);
  });
});

describe('Ajuste de tempo', () => {
  it('calcula el porcentaje y descarta diferencias mayores al 8 %', () => {
    expect(tempoMatch(122, 124).diffPct).toBeCloseTo(-1.61, 1);
    expect(tempoMatch(120, 60).sync).toBe(true); // medio tiempo
    expect(tempoMatch(100, 128).sync).toBe(false);
  });
});

describe('Análisis de pistas demo (RNF-01: error de BPM < 2 %)', () => {
  const sample = DEMOS.slice(0, 3);
  for (const d of sample) {
    it(`${d.title}: BPM de referencia ${d.bpm}`, () => {
      const audio = synthDemo(d);
      const a = analyze(audio.mono, audio.sr);
      expect(Math.abs(a.bpm - d.bpm) / d.bpm).toBeLessThan(0.02);
      expect(a.key.cam).toMatch(/^\d{1,2}[AB]$/);
      expect(a.energy).toBeGreaterThanOrEqual(1);
      expect(a.segments.length).toBeGreaterThan(1);
    }, 60000);
  }
});

describe('Recomendación y transición', () => {
  const tracks: Track[] = DEMOS.slice(0, 4).map((d) => {
    const audio = synthDemo(d, 24);
    return { id: d.id, title: d.title, artist: '', genre: d.genre, source: 'demo', license: '', status: 'completado', addedAt: 0, analysis: analyze(audio.mono, audio.sr) };
  });
  it('ordena candidatas y explica cada una', () => {
    const r = recommend(tracks[0], tracks, 'reglas_ia');
    expect(r).toHaveLength(3);
    expect(r[0].explanation).toMatch(/tonalidad/);
    expect(r[0].similarity).not.toBeNull();
    const rules = recommend(tracks[0], tracks, 'reglas');
    expect(rules[0].similarity).toBeNull();
    expect(topOverlap(rules, r)).toBeGreaterThanOrEqual(0);
  }, 60000);
  it('planifica la transición en límites de compás', () => {
    const p = planTransition(tracks[0].analysis!, tracks[1].analysis!, 16);
    expect(p.sync).toBe(true);
    expect(p.duration).toBeCloseTo((16 * 60) / tracks[0].analysis!.bpm, 3);
    expect(p.total).toBeGreaterThan(p.duration);
  });
});
