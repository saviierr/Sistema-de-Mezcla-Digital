import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Disc3, Shuffle } from 'lucide-react';
import { useLibrary } from '../state/library';
import { WEIGHTS, recommend, type Recommendation, type Variant } from '../engine/recommend';
import { decisions } from '../state/decisions';
import { Waveform } from '../components/Waveform';
import { Bar, Cam, EmptyState, Notice, fmtNum } from '../components/ui';

const LABELS = { tempo: 'Tempo (BPM)', tonalidad: 'Tonalidad (Camelot)', energia: 'Energía', similitud: 'Similitud de audio' } as const;

/** Recomendaciones explicadas (RF-07), control manual (RF-08) y variante con similitud (RF-12). */
export function Recommendations() {
  const { tracks, getTrack } = useLibrary();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const analyzed = tracks.filter((t) => t.status === 'completado' && t.analysis);
  const fromId = params.get('from') ?? analyzed[0]?.id;
  const cur = fromId ? getTrack(fromId) : undefined;
  const [variant, setVariant] = useState<Variant>('reglas_ia');
  const [open, setOpen] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [showExcluded, setShowExcluded] = useState(false);

  const recs = useMemo(() => (cur?.analysis ? recommend(cur, tracks, variant) : []), [cur, tracks, variant]);
  const ok = recs.filter((r) => !r.excluded);
  const excluded = recs.filter((r) => r.excluded);
  const top = ok[0];
  const expanded = open ?? top?.track.id ?? null;

  if (analyzed.length < 2) return <EmptyState title="Aún no hay suficientes canciones analizadas" text="Se necesitan al menos dos canciones con análisis completado para recomendar." action={<Link className="btn btn-secondary" to="/biblioteca">Ver biblioteca</Link>} />;
  if (!cur?.analysis) return <EmptyState title="Elige una canción analizada" text="La canción indicada no tiene análisis." action={<Link className="btn btn-secondary" to="/biblioteca">Ver biblioteca</Link>} />;

  const choose = (r: Recommendation | undefined, chosenId: string) => {
    const chosen = getTrack(chosenId);
    if (!chosen || !top) return;
    decisions.add({
      at: Date.now(), fromId: cur.id, fromTitle: cur.title, recommendedId: top.track.id, recommendedTitle: top.track.title,
      chosenId, chosenTitle: chosen.title, accepted: chosenId === top.track.id, variant, explanation: (r ?? top).explanation,
    });
    nav(`/consola?a=${cur.id}&b=${chosenId}`);
  };

  const w = WEIGHTS[variant];
  return (
    <div className="rec-layout">
      <aside className="col" style={{ gap: 16 }}>
        <section className="card tight">
          <span className="caps" style={{ color: 'var(--deck-a)' }}>Canción actual</span>
          <select className="select" value={cur.id} onChange={(e) => { setParams({ from: e.target.value }); setOpen(null); }} aria-label="Canción actual">
            {analyzed.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
          <div className="row" style={{ gap: 8 }}><span className="data secondary">{cur.analysis.bpm} BPM</span><Cam k={cur.analysis.key.cam} /><span className="data secondary">Energía {cur.analysis.energy}/10</span></div>
          <Waveform analysis={cur.analysis} height={44} color="#2dd4bf" />
        </section>
        <section className="card tight">
          <div className="row">
            <strong className="grow">Similitud de audio (IA)</strong>
            <button className="switch" role="switch" aria-checked={variant === 'reglas_ia'} aria-label="Activar similitud de audio" onClick={() => { setVariant((v) => (v === 'reglas' ? 'reglas_ia' : 'reglas')); setOpen(null); }} />
          </div>
          <p className="small secondary">{variant === 'reglas_ia' ? 'Activada: el ranking combina las reglas musicales con la similitud de timbre y ambiente.' : 'Desactivada: el ranking usa solo reglas musicales (tempo, tonalidad y energía).'}</p>
          <span className="caps">Pesos de la puntuación</span>
          {(Object.keys(w) as (keyof typeof w)[]).map((k) => (
            <div key={k} className="row" style={{ gap: 8 }}>
              <span className="small secondary" style={{ width: 130 }}>{LABELS[k]}</span>
              <Bar value={w[k]} max={40} width={90} color={k === 'similitud' ? 'var(--accent-ia)' : 'var(--accent-rules)'} />
              <span className="data">{w[k]} %</span>
            </div>
          ))}
        </section>
        <Notice>La similitud del prototipo usa una huella espectral calculada en el navegador. En la versión final proviene de Amazon Nova Multimodal Embeddings.</Notice>
      </aside>

      <section className="col" style={{ gap: 12, minWidth: 0 }}>
        <div className="row wrap">
          <h3 className="grow">{ok.length} candidatas ordenadas</h3>
          {excluded.length > 0 && <button className="chip" onClick={() => setShowExcluded((s) => !s)}>Descartadas por reglas: {excluded.length}</button>}
        </div>
        {ok.length === 0 && <EmptyState title="Sin candidatas compatibles" text="Ninguna canción cumple tempo y tonalidad. Revisa las descartadas o carga más canciones." />}
        {ok.map((r, i) => (
          <RecCard key={r.track.id} r={r} rank={i + 1} open={expanded === r.track.id} onToggle={() => setOpen(expanded === r.track.id ? '' : r.track.id)} onChoose={() => choose(r, r.track.id)} isTop={i === 0} />
        ))}
        {showExcluded && excluded.map((r) => <RecCard key={r.track.id} r={r} rank={0} open={expanded === r.track.id} onToggle={() => setOpen(expanded === r.track.id ? '' : r.track.id)} onChoose={() => choose(r, r.track.id)} isTop={false} />)}
        <section className="card tight">
          <div className="row wrap">
            <Shuffle size={16} className="muted" />
            <strong className="grow">Elegir otra canción manualmente</strong>
            <select className="select" value={manual} onChange={(e) => setManual(e.target.value)} aria-label="Elegir otra canción">
              <option value="">Selecciona…</option>
              {analyzed.filter((t) => t.id !== cur.id).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <button className="btn btn-secondary" disabled={!manual} onClick={() => choose(recs.find((x) => x.track.id === manual), manual)}><Disc3 size={16} />Usar en la transición</button>
          </div>
          <p className="small muted">La elección reemplaza a la recomendada en la siguiente transición y queda registrada como decisión manual.</p>
        </section>
      </section>
    </div>
  );
}

function RecCard({ r, rank, open, onToggle, onChoose, isTop }: { r: Recommendation; rank: number; open: boolean; onToggle: () => void; onChoose: () => void; isTop: boolean }) {
  const a = r.track.analysis!;
  const color = r.excluded ? 'var(--state-error)' : r.score >= 75 ? 'var(--state-ok)' : r.score >= 55 ? 'var(--state-warn)' : 'var(--state-error)';
  const max = r.similarity != null ? WEIGHTS.reglas_ia : WEIGHTS.reglas;
  return (
    <article className={`card tight rec ${isTop ? 'selected' : ''}`}>
      <div className="row" style={{ gap: 14 }}>
        <span className="data muted">{rank ? `#${rank}` : '—'}</span>
        <div className="col grow" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 8 }}><strong>{r.track.title}</strong><Cam k={a.key.cam} /><span className="data muted">{a.bpm} BPM</span>{r.excluded && <span className="badge error">Descartada</span>}</div>
          <div className="row wrap" style={{ gap: 6 }}>{r.reasons.map((x) => <span key={x} className="chip">{x}</span>)}</div>
        </div>
        <div className="col" style={{ alignItems: 'flex-end', gap: 0 }}><span className="data-lg" style={{ color }}>{Math.round(r.score)}</span><span className="small muted">de 100</span></div>
        <button className="btn btn-ghost icon-btn" onClick={onToggle} aria-expanded={open} aria-label="Ver explicación">{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
      </div>
      {open && (
        <div className="inset col" style={{ gap: 10 }}>
          <p><strong>Por qué: </strong>{r.explanation}</p>
          {(Object.keys(r.parts) as (keyof typeof r.parts)[]).filter((k) => max[k] > 0).map((k) => (
            <div key={k} className="row" style={{ gap: 10 }}>
              <span className="small secondary" style={{ width: 130 }}>{LABELS[k]}</span>
              <Bar value={r.parts[k]} max={max[k]} width={240} color={k === 'similitud' ? 'var(--accent-ia)' : 'var(--accent-rules)'} />
              <span className="data">{fmtNum(r.parts[k], 1)} / {max[k]}</span>
            </div>
          ))}
          <div className="row"><button className="btn btn-primary" onClick={onChoose}><Disc3 size={16} />{isTop ? 'Aceptar y mezclar' : 'Elegir esta y mezclar'}</button></div>
        </div>
      )}
    </article>
  );
}
