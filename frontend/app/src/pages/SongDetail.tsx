import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Disc3, Pause, Play, Sparkles } from 'lucide-react';
import { useLibrary } from '../state/library';
import { similarityMap } from '../engine/recommend';
import { toBuffer, usePlayer } from '../engine/player';
import { Waveform } from '../components/Waveform';
import { Badge, Bar, Cam, EmptyState, ErrorState, Notice, StatCard, StatusBadge, energyColor, fmtNum, fmtTime } from '../components/ui';

type Tab = 'resumen' | 'estructura' | 'similitud';

/** Ficha de la canción y análisis musical (RF-04, RF-05, RF-06). */
export function SongDetail() {
  const { id = '' } = useParams();
  const { getTrack, getAudio, tracks } = useLibrary();
  const t = getTrack(id);
  const [tab, setTab] = useState<Tab>('resumen');
  const player = usePlayer();
  const sims = useMemo(() => (t && t.analysis ? similarityMap(t, tracks) : new Map<string, number>()), [t, tracks]);

  if (!t) return <ErrorState title="Canción no encontrada" text="Puede que se haya quitado de la biblioteca." action={<Link className="btn btn-secondary" to="/biblioteca">Ir a la biblioteca</Link>} />;
  if (t.status === 'error') return <ErrorState title={`No se pudo analizar “${t.title}”`} text={t.error ?? 'Error de análisis'} action={<Link className="btn btn-secondary" to="/biblioteca">Volver a la biblioteca</Link>} />;
  if (!t.analysis) return <EmptyState title="Análisis en curso" text={`“${t.title}” está ${t.status === 'en_proceso' ? 'en análisis' : 'en la cola de análisis'}. La ficha aparecerá al terminar.`} action={<StatusBadge status={t.status} />} />;

  const a = t.analysis;
  const audio = getAudio(t.id);
  const toggle = () => {
    if (player.playing) return player.stop();
    if (audio) player.play(toBuffer(audio), a.first + a.introEnd * 4 * 60 / a.bpm);
  };
  const ranked = [...sims.entries()].sort((x, y) => y[1] - x[1]);
  const maxBar = Math.max(...a.bars, 1e-6);

  return (
    <div className="col" style={{ gap: 20 }}>
      <div className="row wrap" style={{ gap: 16 }}>
        <span className="art lg" style={{ ['--h' as string]: (parseInt(t.id.replace(/\D/g, '') || '1') * 47) % 360 }} />
        <div className="col grow" style={{ gap: 4, minWidth: 260 }}>
          <div className="row" style={{ gap: 10 }}><h2>{t.title}</h2><StatusBadge status="completado" label="Análisis completado" /></div>
          <span className="small secondary">{t.genre} · {t.source === 'demo' ? 'Demo sintetizada' : t.fileName} · {fmtTime(a.duration)} · {t.license}</span>
        </div>
        <button className="btn btn-secondary" onClick={toggle} disabled={!audio}>{player.playing ? <Pause size={16} /> : <Play size={16} />}{player.playing ? 'Detener' : 'Escuchar'}</button>
        <Link className="btn btn-secondary" to={`/consola?a=${t.id}`}><Disc3 size={16} />Cargar en plato A</Link>
        <Link className="btn btn-primary" to={`/recomendaciones?from=${t.id}`}><Sparkles size={16} />Ver recomendaciones</Link>
      </div>
      <div className="tabs" role="tablist">
        {(['resumen', 'estructura', 'similitud'] as Tab[]).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {k === 'resumen' ? 'Resumen' : k === 'estructura' ? 'Estructura' : 'Similitud de audio'}
          </button>
        ))}
      </div>

      {tab === 'resumen' && (
        <>
          <div className="grid stats-grid">
            <StatCard label="Tempo" value={`${a.bpm.toFixed(1)} BPM`} detail={`Primer pulso en ${fmtNum(a.first, 2)} s`} />
            <StatCard label="Tonalidad" value={a.key.cam} detail={`${a.key.name.replace('m', ' menor')}${a.key.minor ? '' : ' mayor'} · notación Camelot`} />
            <StatCard label="Energía" value={`${a.energy} / 10`} detail="Estimación por RMS, brillo y tempo" />
            <StatCard label="Compases" value={a.nbars} detail={`Intro hasta el compás ${a.introEnd} · outro desde el ${a.outro}`} />
          </div>
          <section className="card">
            <div className="row"><h3 className="grow">Forma de onda y estructura</h3><span className="small muted">Graves · medios · agudos</span></div>
            <Waveform analysis={a} height={120} segments showBeats={false} playhead={player.playing ? player.position : null} label={`Forma de onda de ${t.title}`} />
            <div className="row wrap small secondary" style={{ gap: 16 }}>
              {a.segments.map((s, i) => <span key={i}><strong className="text-primary">{s.label}</strong> {fmtTime(s.start)}–{fmtTime(s.end)}</span>)}
            </div>
          </section>
          <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 420px' }}>
            <section className="card">
              <h3>Energía por compás</h3>
              <div className="energy-bars" role="img" aria-label="Energía RMS por compás">
                {a.bars.map((v, i) => <i key={i} title={`Compás ${i + 1}`} style={{ height: `${(v / maxBar) * 100}%`, background: i < a.introEnd || i >= a.outro ? 'var(--energy-low)' : energyColor(Math.round((v / maxBar) * 10)) }} />)}
              </div>
              <p className="small secondary">La salida recomendada empieza en el compás {a.outro} (inicio del outro), en un límite de frase de 4 compases.</p>
            </section>
            <section className="card">
              <h3>Cómo se obtuvo</h3>
              <ul className="col how">
                <li className="row"><span className="col grow"><strong>Pulsos y BPM</strong><span className="small muted">Detector de ataques y autocorrelación en el navegador. Final: librosa.</span></span><Badge tone="ok">Prototipo</Badge></li>
                <li className="row"><span className="col grow"><strong>Tonalidad → Camelot</strong><span className="small muted">Croma + perfiles de Krumhansl. Final: Essentia KeyExtractor.</span></span><Badge tone="ok">Prototipo</Badge></li>
                <li className="row"><span className="col grow"><strong>Embedding de audio</strong><span className="small muted">Final: Amazon Nova Multimodal Embeddings (Bedrock). Hoy: huella espectral local.</span></span><Badge tone="info">Planificado</Badge></li>
              </ul>
            </section>
          </div>
        </>
      )}

      {tab === 'estructura' && (
        <section className="card">
          <h3>Rejilla de pulsos y frases</h3>
          <Waveform analysis={a} height={140} showBeats segments marks={[{ t: a.first + a.introEnd * 240 / a.bpm, color: 'var(--deck-a)' }, { t: a.first + a.outro * 240 / a.bpm, color: 'var(--deck-b)' }]} />
          <div className="row wrap small secondary" style={{ gap: 16 }}>
            <span><i className="dot" style={{ background: 'var(--deck-a)' }} /> Fin de la intro (punto de entrada)</span>
            <span><i className="dot" style={{ background: 'var(--deck-b)' }} /> Inicio del outro (punto de salida)</span>
            <span>Líneas claras: primer tiempo de cada compás</span>
          </div>
          <table className="table">
            <thead><tr><th>Segmento</th><th>Inicio</th><th>Fin</th><th>Duración</th></tr></thead>
            <tbody>{a.segments.map((s, i) => <tr key={i}><td>{s.label}</td><td className="data">{fmtTime(s.start)}</td><td className="data">{fmtTime(s.end)}</td><td className="data">{fmtTime(s.end - s.start)}</td></tr>)}</tbody>
          </table>
        </section>
      )}

      {tab === 'similitud' && (
        <section className="card">
          <h3>Canciones que suenan parecido</h3>
          <Notice>Prototipo: la similitud se calcula con una huella espectral local (bandas de frecuencia), no con un modelo de IA. En la versión final se usa el embedding de Amazon Nova Multimodal Embeddings y la misma similitud de coseno.</Notice>
          {ranked.length === 0 ? <EmptyState title="Sin datos suficientes" text="Se necesitan al menos dos canciones analizadas." /> : (
            <ul className="col" style={{ gap: 8 }}>
              {ranked.map(([tid, s]) => {
                const o = getTrack(tid)!;
                return (
                  <li key={tid} className="inset row">
                    <Link to={`/cancion/${tid}`} className="strong grow ellipsis">{o.title}</Link>
                    <Cam k={o.analysis!.key.cam} /><span className="data muted">{o.analysis!.bpm} BPM</span>
                    <Bar value={s} width={160} color="var(--accent-ia)" /><span className="data">{fmtNum(s, 2)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
