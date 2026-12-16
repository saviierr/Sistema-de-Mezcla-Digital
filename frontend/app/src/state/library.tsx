/**
 * Estado de la biblioteca en el navegador.
 * DATOS DE PRUEBA: las pistas demo se sintetizan localmente y los archivos cargados
 * solo viven en memoria. En la versión final este módulo llama a la API
 * (API Gateway + Lambda) y el audio se guarda en S3 con URL firmadas.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Analysis, AudioData, Track } from '../engine/types';
import { DEMOS } from '../engine/demo';

export const ACCEPTED = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave'];
export const ACCEPTED_EXT = /\.(mp3|wav)$/i;
export const MAX_MB = 50;
const ANALYSIS_SR = 22050;

interface WorkerReply { ok: boolean; id: string; analysis?: Analysis; mono?: Float32Array; sr?: number; error?: string }

interface LibraryValue {
  tracks: Track[];
  ready: boolean;
  getAudio: (id: string) => AudioData | undefined;
  getTrack: (id: string) => Track | undefined;
  addFiles: (files: File[]) => { accepted: number; rejected: { name: string; reason: string }[] };
  retry: (id: string) => void;
  remove: (id: string) => void;
}

const LibraryContext = createContext<LibraryValue | null>(null);

/** Decodifica y remuestrea a mono 22 050 Hz con un OfflineAudioContext. */
async function decodeFile(file: File): Promise<AudioData> {
  const bytes = await file.arrayBuffer();
  const tmp = new OfflineAudioContext(1, 1, ANALYSIS_SR);
  const decoded = await tmp.decodeAudioData(bytes);
  const length = Math.ceil(decoded.duration * ANALYSIS_SR);
  const ctx = new OfflineAudioContext(1, length, ANALYSIS_SR);
  const src = ctx.createBufferSource();
  src.buffer = decoded;
  src.connect(ctx.destination);
  src.start();
  const rendered = await ctx.startRendering();
  return { mono: rendered.getChannelData(0).slice(), sr: ANALYSIS_SR };
}

export function validateFile(file: File): string | null {
  if (!ACCEPTED_EXT.test(file.name) && !ACCEPTED.includes(file.type)) return 'Formato no admitido: usa MP3 o WAV';
  if (file.size > MAX_MB * 1024 * 1024) return `El archivo supera ${MAX_MB} MB`;
  if (file.size === 0) return 'El archivo está vacío';
  return null;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<Track[]>(() =>
    DEMOS.map((d, i) => ({
      id: d.id, title: d.title, artist: 'Demo sintetizada', genre: d.genre, source: 'demo' as const,
      license: 'Generada por el equipo (sin derechos)', status: 'pendiente' as const, addedAt: Date.now() - (DEMOS.length - i) * 60000,
    })),
  );
  const audio = useRef(new Map<string, AudioData>());
  const files = useRef(new Map<string, File>());
  const worker = useRef<Worker | null>(null);
  const queue = useRef<string[]>([]);
  const busy = useRef(false);

  const patch = useCallback((id: string, p: Partial<Track>) => setTracks((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t))), []);

  const pump = useCallback(async () => {
    if (busy.current || !worker.current) return;
    const id = queue.current.shift();
    if (!id) return;
    busy.current = true;
    patch(id, { status: 'en_proceso', error: undefined });
    try {
      if (id.startsWith('d')) {
        worker.current.postMessage({ type: 'demo', id });
      } else {
        const f = files.current.get(id);
        if (!f) throw new Error('Archivo no disponible');
        const data = await decodeFile(f);
        audio.current.set(id, data);
        const copy = data.mono.slice();
        worker.current.postMessage({ type: 'file', id, mono: copy, sr: data.sr }, [copy.buffer]);
      }
    } catch (e) {
      patch(id, { status: 'error', error: e instanceof Error && e.message ? `No se pudo decodificar el audio (${e.message})` : 'No se pudo decodificar el audio' });
      busy.current = false;
      void pump();
    }
  }, [patch]);

  useEffect(() => {
    const w = new Worker(new URL('../engine/analysis.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (ev: MessageEvent<WorkerReply>) => {
      const r = ev.data;
      if (r.ok && r.analysis) {
        if (r.mono && r.sr) audio.current.set(r.id, { mono: r.mono, sr: r.sr });
        patch(r.id, { status: 'completado', analysis: r.analysis });
      } else {
        patch(r.id, { status: 'error', error: r.error || 'Error de análisis' });
      }
      busy.current = false;
      void pump();
    };
    queue.current.push(...DEMOS.map((d) => d.id));
    void pump();
    return () => { w.terminate(); worker.current = null; queue.current = []; busy.current = false; };
  }, [patch, pump]);

  const addFiles = useCallback((list: File[]) => {
    const rejected: { name: string; reason: string }[] = [];
    const fresh: Track[] = [];
    for (const f of list) {
      const reason = validateFile(f);
      const id = 'u' + Math.random().toString(36).slice(2, 9);
      const base = { id, title: f.name.replace(/\.[^.]+$/, ''), artist: 'Archivo local', genre: 'Sin género', source: 'local' as const, license: 'Declarada libre o CC por el usuario', fileName: f.name, addedAt: Date.now() };
      if (reason) {
        rejected.push({ name: f.name, reason });
        fresh.push({ ...base, status: 'error', error: reason });
      } else {
        files.current.set(id, f);
        fresh.push({ ...base, status: 'pendiente' });
        queue.current.push(id);
      }
    }
    setTracks((ts) => [...fresh, ...ts]);
    setTimeout(() => void pump(), 0);
    return { accepted: list.length - rejected.length, rejected };
  }, [pump]);

  const retry = useCallback((id: string) => {
    if (!files.current.has(id) && !id.startsWith('d')) return;
    patch(id, { status: 'pendiente', error: undefined });
    queue.current.push(id);
    void pump();
  }, [patch, pump]);

  const remove = useCallback((id: string) => {
    files.current.delete(id); audio.current.delete(id);
    setTracks((ts) => ts.filter((t) => t.id !== id));
  }, []);

  const value = useMemo<LibraryValue>(() => ({
    tracks,
    ready: tracks.some((t) => t.status === 'completado'),
    getAudio: (id) => audio.current.get(id),
    getTrack: (id) => tracks.find((t) => t.id === id),
    addFiles, retry, remove,
  }), [tracks, addFiles, retry, remove]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryValue {
  const v = useContext(LibraryContext);
  if (!v) throw new Error('useLibrary debe usarse dentro de LibraryProvider');
  return v;
}
