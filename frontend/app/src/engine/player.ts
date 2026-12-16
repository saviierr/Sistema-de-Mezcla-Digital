/** Reproductor sencillo sobre Web Audio API (RF-10). */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioData } from './types';

let shared: AudioContext | null = null;
export function audioContext(): AudioContext {
  if (!shared) shared = new AudioContext({ latencyHint: 'interactive' });
  return shared;
}

export function toBuffer(data: AudioData): AudioBuffer {
  const ctx = audioContext();
  const b = ctx.createBuffer(1, data.mono.length, data.sr);
  b.copyToChannel(data.mono.slice(), 0);
  return b;
}

export function usePlayer() {
  const src = useRef<AudioBufferSourceNode | null>(null);
  const gain = useRef<GainNode | null>(null);
  const start = useRef({ at: 0, offset: 0, duration: 0 });
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const raf = useRef(0);

  const stop = useCallback(() => {
    if (src.current) { src.current.onended = null; try { src.current.stop(); } catch { /* ya detenido */ } }
    src.current = null;
    setPlaying(false);
    cancelAnimationFrame(raf.current);
  }, []);

  const play = useCallback((buffer: AudioBuffer, offset = 0, volume = 0.9) => {
    stop();
    const ctx = audioContext();
    void ctx.resume();
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = volume;
    s.connect(g).connect(ctx.destination);
    s.start(ctx.currentTime + 0.03, offset);
    s.onended = () => { setPlaying(false); cancelAnimationFrame(raf.current); };
    src.current = s; gain.current = g;
    start.current = { at: ctx.currentTime + 0.03, offset, duration: buffer.duration };
    setPlaying(true);
    const loop = () => {
      const p = start.current.offset + Math.max(0, ctx.currentTime - start.current.at);
      setPosition(Math.min(p, start.current.duration));
      raf.current = requestAnimationFrame(loop);
    };
    loop();
  }, [stop]);

  const setVolume = useCallback((v: number) => { if (gain.current) gain.current.gain.value = v; }, []);

  useEffect(() => stop, [stop]);
  return { play, stop, playing, position, setPosition, setVolume };
}
