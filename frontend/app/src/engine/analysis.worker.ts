/// <reference lib="webworker" />
/**
 * Worker de análisis: ejecuta el análisis fuera del hilo de la interfaz (RNF-04).
 * Equivale, en el prototipo local, al worker Lambda de análisis de la arquitectura AWS.
 */
import { analyze } from './analysis';
import { DEMOS, synthDemo } from './demo';

type Req =
  | { type: 'demo'; id: string }
  | { type: 'file'; id: string; mono: Float32Array; sr: number };

self.onmessage = (ev: MessageEvent<Req>) => {
  const msg = ev.data;
  try {
    let mono: Float32Array;
    let sr: number;
    if (msg.type === 'demo') {
      const spec = DEMOS.find((d) => d.id === msg.id);
      if (!spec) throw new Error('Pista demo desconocida');
      const audio = synthDemo(spec);
      mono = audio.mono; sr = audio.sr;
    } else {
      mono = msg.mono; sr = msg.sr;
    }
    const analysis = analyze(mono, sr);
    const transfer: Transferable[] = [analysis.wave.buffer];
    if (msg.type === 'demo') transfer.push(mono.buffer);
    (self as unknown as Worker).postMessage({ ok: true, id: msg.id, analysis, mono: msg.type === 'demo' ? mono : undefined, sr }, transfer);
  } catch (e) {
    (self as unknown as Worker).postMessage({ ok: false, id: msg.id, error: e instanceof Error ? e.message : String(e) });
  }
};
