import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, Pause, Play, RefreshCw, Shuffle } from 'lucide-react';
import { useLibrary } from '../state/library';
import { recommend } from '../engine/recommend';
import { curveValue, planTransition, renderTransition, type DeckAutomation, type TransitionPlan } from '../engine/mixer';
import { usePlayer } from '../engine/player';
import { decisions } from '../state/decisions';
import type { Track } from '../engine/types';
import { Waveform } from '../components/Waveform';
import { Bar, Cam, EmptyState, ErrorState, Notice, fmtNum, fmtTime } from '../components/ui';

const LENGTHS = [8, 16, 32];

/** Live Console (RF-09, RF-10): dos platos, formas de onda, controles y previsualización de la transición. */
export function LiveConsole() {
  const { tracks, getTrack, getAudio } = useLibrary();
  const [params] = useSearchParams();
  const analyzed = tracks.filter((t) => t.status === 'completado' && t.analysis);
  const A = getTrack(params.get('a') ?? '') ?? analyzed[0];
  const recs = useMemo(() => (A?.analysis ? recommend(A, tracks, 'reglas_ia') : []), [A, tracks]);
  const B = getTrack(params.get('b') ?? '') ?? recs.find((r) => !r.excluded)?.track;
  const rec = recs.find((r) => r.track.id === B?.id);

  const [beats, setBeats] = useState(16);
  const [volume, setVolume] = useState(0.85);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [state, setState] = useState<'idle' | 'rendering' | 'ready' | 'error'>('idle');
  const [error, setError] = useState('');
  const player = usePlayer();
  const plan = useMemo<TransitionPlan | null>(() => (A?.analysis && B?.analysis ? planTransition(A.analysis, B.analysis, beats) : null), [A, B, beats]);
  const key = `${A?.id}-${B?.id}-${beats}`;
  const lastKey = useRef('');

  useEffect(() => { player.stop(); setBuffer(null); setState('idle'); player.setPosition(0); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => player.setVolume(volume), [volume, player]);

  if (analyzed.length < 2) return <EmptyState title="La consola necesita dos canciones analizadas" text="Espera a que termine el análisis o carga más canciones." action={<Link className="btn btn-secondary" to="/biblioteca">Ver biblioteca</Link>} />;
  if (!A?.analysis || !B?.analysis || !plan) return <ErrorState title="No se pudo preparar la transición" text="Una de las canciones no tiene análisis." action={<Link className="btn btn-secondary" to="/recomendaciones">Ir a recomendaciones</Link>} />;

  const generate = async () => {
    const aAudio = getAudio(A.id), bAudio = getAudio(B.id);
    if (!aAudio || !bAudio) { setState('error'); setError('El audio de una de las canciones no está disponible en memoria.'); return; }
    setState('rendering');
    await new Promise((r) => setTimeout(r, 30));
    try {
      const buf = await renderTransition(aAudio, bAudio, plan);
      setBuffer(buf); setState('ready'); lastKey.current = key;
      player.play(buf, 0, volume);
    } catch (e) {
      setState('error'); setError(e instanceof Error ? e.message : 'Error al generar la transición');
    }
  };
  const toggle = () => {
    if (player.playing) return player.stop();
    if (buffer && lastKey.current === key) player.play(buffer, player.position >= plan.total - 0.1 ? 0 : player.position, volume);
    else void generate();
  };

  const pos = player.position;
  const x = Math.max(0, Math.min(1, (pos - plan.preRoll) / plan.duration));
  const phase = pos < plan.preRoll ? 'Suena el plato A' : pos < plan.preRoll + plan.duration ? `Transición en curso · ${Math.min(plan.beats, Math.floor(x * plan.beats) + 1)} / ${plan.beats} tiempos` : 'Suena el plato B';
  const aPos = plan.aFrom + pos;
  const bPos = plan.bMixIn + (pos - plan.preRoll) * plan.rate;
  const bFrom = plan.bMixIn - plan.preRoll * plan.rate;
  const bTo = plan.bMixIn + (plan.duration + plan.postRoll) * plan.rate;
  const decs = decisions.list().slice(0, 4);

  return (
    <div className="col" style={{ gap: 16 }}>
      <section className="card tight console-transport">
        <div className="row wrap">
          <button className="btn btn-primary" onClick={toggle} disabled={state === 'rendering'}>
            {state === 'rendering' ? <Loader2 size={16} className="spin" /> : player.playing ? <Pause size={16} /> : <Play size={16} />}
            {state === 'rendering' ? 'Generando transición…' : player.playing ? 'Pausar' : buffer ? 'Reproducir previa' : 'Generar y escuchar transición'}
          </button>
          <span className="caps">Duración</span>
          <div className="row" style={{ gap: 4 }} role="group" aria-label="Duración de la transición">
            {LENGTHS.map((l) => <button key={l} className={`chip ${beats === l ? 'on' : ''}`} onClick={() => setBeats(l)}>{l} tiempos</button>)}
          </div>
          <span className="caps">Salida</span>
          <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volumen de salida" style={{ width: 110 }} />
          <span className="grow" />
          <span className={`badge ${player.playing ? 'ok' : 'info'}`}>{player.playing ? phase : state === 'ready' ? 'Previa lista' : 'En espera'}</span>
          <span className="data">{fmtTime(pos)} / {fmtTime(plan.total)}</span>
        </div>
        <div className="lanes">
          <div className="lane" style={{ ['--c' as string]: 'var(--deck-a)' }}><span className="lane-tag">A</span><Waveform analysis={A.analysis} from={plan.aFrom} to={plan.aFrom + plan.total} height={72} showBeats playhead={aPos} marks={[{ t: plan.aMixOut, color: 'rgba(167,139,250,.9)' }]} label="Forma de onda del plato A" /></div>
          <div className="lane" style={{ ['--c' as string]: 'var(--deck-b)' }}><span className="lane-tag">B</span><Waveform analysis={B.analysis} from={bFrom} to={bTo} height={72} showBeats playhead={pos >= plan.preRoll ? bPos : null} marks={[{ t: plan.bMixIn, color: 'rgba(167,139,250,.9)' }]} label="Forma de onda del plato B" /></div>
          <div className="lane-progress"><i style={{ left: `${(plan.preRoll / plan.total) * 100}%`, width: `${(plan.duration / plan.total) * 100}%` }} /><b style={{ left: `${(pos / plan.total) * 100}%` }} /></div>
        </div>
      </section>

      <div className="console-grid">
        <Deck id="A" track={A} auto={plan.a} x={x} active={pos <= plan.preRoll + plan.duration} rate={1} remaining={A.analysis.duration - aPos} />
        <section className="card tight">
          <span className="caps">Transición</span>
          <h3>{A.title} → {B.title}</h3>
          <p className="small secondary">{plan.technique}.</p>
          {rec && <div className="inset small"><strong>Por qué esta canción: </strong>{rec.explanation}</div>}
          <div className="col" style={{ gap: 6 }}>
            <span className="caps">Crossfader</span>
            <div className="crossfader"><i style={{ left: `calc(${(0.5 - curveValue(plan.a.vol, x) / 2 + curveValue(plan.b.vol, x) / 2) * 100}% - 7px)` }} /></div>
            <div className="row small muted"><span className="grow">A</span><span>B</span></div>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <Link className="btn btn-secondary" to={`/recomendaciones?from=${A.id}`}><Shuffle size={16} />Elegir otra</Link>
            <Link className="btn btn-ghost" to={`/consola?a=${B.id}`}><RefreshCw size={16} />Continuar desde B</Link>
          </div>
          {state === 'error' && <div className="notice" style={{ color: 'var(--state-error)' }}>{error}</div>}
          <span className="caps">Registro de decisiones</span>
          <ul className="log">
            {decs.length === 0 ? <li className="muted">Sin decisiones registradas todavía.</li> : decs.map((d) => <li key={d.at}><span className="data muted">{new Date(d.at).toLocaleTimeString()}</span> {d.fromTitle} → {d.chosenTitle} · {d.accepted ? 'recomendación aceptada' : 'elección manual'}</li>)}
          </ul>
        </section>
        <Deck id="B" track={B} auto={plan.b} x={x} active={pos >= plan.preRoll} rate={plan.rate} remaining={B.analysis.duration - Math.max(plan.bMixIn, bPos)} />
      </div>
      <Notice>La transición se genera en el navegador (WSOLA + automatización de EQ y volumen) a partir del análisis real de ambas canciones. En la versión final la genera el worker de mezcla en AWS y se descarga desde S3.</Notice>
    </div>
  );
}

function Deck({ id, track, auto, x, active, rate, remaining }: { id: 'A' | 'B'; track: Track; auto: DeckAutomation; x: number; active: boolean; rate: number; remaining: number }) {
  const a = track.analysis!;
  const c = id === 'A' ? 'var(--deck-a)' : 'var(--deck-b)';
  const m = {
    Volumen: curveValue(auto.vol, x),
    Graves: 1 + curveValue(auto.low, x) / 32,
    Medios: 1 + curveValue(auto.mid, x) / 14,
    Agudos: 1 + curveValue(auto.high, x) / 6,
    Filtro: Math.log10(curveValue(auto.hp, x) / 10) / Math.log10(250),
  };
  return (
    <section className="card tight deck" style={{ ['--c' as string]: c, opacity: active ? 1 : 0.6 }}>
      <div className="row"><div className="col grow" style={{ gap: 0 }}><strong className="ellipsis">{track.title}</strong><span className="small muted">{track.genre}</span></div><span className="deck-tag">{id}</span></div>
      <div className="deck-stats">
        <div><span className="caps">BPM</span><b className="data">{fmtNum(a.bpm * rate, 1)}</b></div>
        <div><span className="caps">Clave</span><Cam k={a.key.cam} /></div>
        <div><span className="caps">Tempo</span><b className="data">{rate === 1 ? '±0,0 %' : `${rate > 1 ? '+' : '−'}${fmtNum(Math.abs(rate - 1) * 100, 1)} %`}</b></div>
        <div><span className="caps">Resta</span><b className="data">{fmtTime(remaining)}</b></div>
      </div>
      <Waveform analysis={a} height={44} segments color={id === 'A' ? '#2dd4bf' : '#fb923c'} />
      <div className="col" style={{ gap: 8 }}>
        {Object.entries(m).map(([k, v]) => (
          <div key={k} className="row" style={{ gap: 10 }}><span className="caps" style={{ width: 64 }}>{k}</span><span className="grow"><Bar value={Math.max(0, Math.min(1, v))} width="100%" color={c} /></span></div>
        ))}
      </div>
    </section>
  );
}
