import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLibrary } from '../state/library';
import { recommend, topOverlap } from '../engine/recommend';
import { decisions, votes } from '../state/decisions';
import { Cam, StatCard, StatusBadge } from '../components/ui';

export function Dashboard() {
  const { tracks } = useLibrary();
  const done = tracks.filter((t) => t.status === 'completado' && t.analysis);
  const working = tracks.filter((t) => t.status === 'en_proceso' || t.status === 'pendiente').length;
  const errors = tracks.filter((t) => t.status === 'error').length;
  const loading = done.length === 0 && working > 0;

  const bins = [110, 114, 118, 120, 122, 124, 126, 128, 132];
  const hist = bins.map((b, i) => ({ b, n: done.filter((t) => t.analysis!.bpm >= b && t.analysis!.bpm < (bins[i + 1] ?? 999)).length }));
  const maxN = Math.max(1, ...hist.map((h) => h.n));

  const cur = done[0];
  const ia = cur ? recommend(cur, tracks, 'reglas_ia') : [];
  const rules = cur ? recommend(cur, tracks, 'reglas') : [];
  const best = ia.find((r) => !r.excluded);
  const decs = decisions.list();
  const vts = votes.list();

  return (
    <div className="col" style={{ gap: 20 }}>
      <div className="grid stats-grid">
        <StatCard label="Canciones" value={tracks.length} detail={`${tracks.filter((t) => t.source === 'local').length} cargadas por ti · ${tracks.filter((t) => t.source === 'demo').length} demo`} />
        <StatCard label="Analizadas" value={done.length} loading={loading} detail={`${tracks.length ? Math.round((done.length / tracks.length) * 100) : 0} % de la biblioteca`} />
        <StatCard label="En análisis" value={working} detail="Worker en segundo plano" />
        <StatCard label="Con error" value={errors} detail={errors ? 'Revisa la biblioteca' : 'Sin errores'} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 400px' }}>
        <section className="card">
          <div className="row"><h3 className="grow">Distribución de tempo</h3><span className="caps">BPM</span></div>
          {loading ? <div className="skeleton" style={{ height: 180 }} /> : (
            <div className="histogram" role="img" aria-label="Histograma de BPM de la biblioteca">
              {hist.map((h) => (
                <div key={h.b} className="col" style={{ alignItems: 'center', gap: 6 }}>
                  <span className="small muted">{h.n || ''}</span>
                  <i style={{ height: `${(h.n / maxN) * 140 + 4}px`, background: h.b >= 120 && h.b < 126 ? 'var(--accent-brand)' : 'var(--border-strong)' }} />
                  <span className="data muted">{h.b}</span>
                </div>
              ))}
            </div>
          )}
          <p className="small secondary">Las canciones entre 120 y 126 BPM se pueden encadenar con ajustes de tempo menores al 3 %.</p>
        </section>
        <section className="card">
          <h3>Actividad reciente</h3>
          <ul className="activity">
            {[...tracks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 5).map((t) => (
              <li key={t.id} className="row">
                <span className="col grow" style={{ gap: 2 }}>
                  <Link to={`/cancion/${t.id}`} className="strong ellipsis">{t.title}</Link>
                  <span className="small muted ellipsis">{t.status === 'completado' && t.analysis ? `${t.analysis.bpm} BPM · ${t.analysis.key.cam} · energía ${t.analysis.energy}` : t.error ?? (t.status === 'en_proceso' ? 'Analizando…' : 'En cola de análisis')}</span>
                </span>
                <StatusBadge status={t.status} />
              </li>
            ))}
            {decs.slice(0, 2).map((d) => (
              <li key={d.at} className="row">
                <span className="col grow" style={{ gap: 2 }}><strong className="ellipsis">{d.fromTitle} → {d.chosenTitle}</strong><span className="small muted">{d.accepted ? 'Recomendación aceptada' : 'Elegida manualmente'}</span></span>
                <span className="badge ok">Decisión</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 400px' }}>
        <section className="card">
          <h3>Siguiente transición sugerida</h3>
          {cur && best ? (
            <div className="row wrap">
              <span className="deck-pill" style={{ ['--c' as string]: 'var(--deck-a)' }}><strong>{cur.title}</strong><Cam k={cur.analysis!.key.cam} /></span>
              <ArrowRight size={18} className="muted" />
              <span className="deck-pill" style={{ ['--c' as string]: 'var(--deck-b)' }}><strong>{best.track.title}</strong><Cam k={best.track.analysis!.key.cam} /></span>
              <span className="grow" />
              <span className="data-lg" style={{ color: 'var(--state-ok)' }}>{Math.round(best.score)}</span>
              <Link className="btn btn-primary" to={`/consola?a=${cur.id}&b=${best.track.id}`}>Abrir Live Console</Link>
            </div>
          ) : <div className="skeleton" style={{ height: 44 }} />}
        </section>
        <section className="card">
          <h3>Laboratorio A/B</h3>
          <p className="small secondary">
            {cur ? `Para “${cur.title}”, el top 3 coincide en ${topOverlap(rules, ia)} de 3 canciones entre reglas y reglas + similitud.` : 'Esperando el análisis.'} Prueba a ciegas: {vts.length} {vts.length === 1 ? 'voto registrado' : 'votos registrados'}.
          </p>
          <Link className="btn btn-secondary" to="/laboratorio">Abrir laboratorio</Link>
        </section>
      </div>
    </div>
  );
}
