import { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, Trash2, Upload } from 'lucide-react';
import { useLibrary } from '../state/library';
import type { AnalysisStatus, Track } from '../engine/types';
import { camelotRelation } from '../engine/recommend';
import { Bar, Cam, EmptyState, StatusBadge, energyColor, fmtTime } from '../components/ui';

type SortKey = 'title' | 'bpm' | 'energy' | 'added';
const STATUSES: { v: AnalysisStatus | 'todos'; l: string }[] = [
  { v: 'todos', l: 'Todos' }, { v: 'completado', l: 'Completados' }, { v: 'en_proceso', l: 'Analizando' }, { v: 'pendiente', l: 'En cola' }, { v: 'error', l: 'Con error' },
];

/** Biblioteca musical (RF-03): listado, búsqueda, filtros y estado de análisis. */
export function Library() {
  const { tracks, retry, remove } = useLibrary();
  const { openUpload } = useOutletContext<{ openUpload: () => void }>();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<AnalysisStatus | 'todos'>('todos');
  const [bpm, setBpm] = useState('todos');
  const [keyRef, setKeyRef] = useState('todas');
  const [sort, setSort] = useState<SortKey>('added');
  const q = params.get('q') ?? '';

  const keys = useMemo(() => [...new Set(tracks.map((t) => t.analysis?.key.cam).filter(Boolean) as string[])].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b)), [tracks]);

  const rows = useMemo(() => {
    const text = q.trim().toLowerCase();
    let list = tracks.filter((t) => {
      if (status !== 'todos' && t.status !== status) return false;
      if (text) {
        const hay = `${t.title} ${t.genre} ${t.analysis?.bpm ?? ''} ${t.analysis?.key.cam ?? ''}`.toLowerCase();
        if (!hay.includes(text)) return false;
      }
      if (bpm !== 'todos') {
        const [lo, hi] = bpm.split('-').map(Number);
        if (!t.analysis || t.analysis.bpm < lo || t.analysis.bpm > hi) return false;
      }
      if (keyRef !== 'todas') {
        if (!t.analysis || !camelotRelation(keyRef, t.analysis.key.cam).compatible) return false;
      }
      return true;
    });
    const by: Record<SortKey, (a: Track, b: Track) => number> = {
      title: (a, b) => a.title.localeCompare(b.title),
      bpm: (a, b) => (a.analysis?.bpm ?? 999) - (b.analysis?.bpm ?? 999),
      energy: (a, b) => (b.analysis?.energy ?? -1) - (a.analysis?.energy ?? -1),
      added: (a, b) => b.addedAt - a.addedAt,
    };
    list = [...list].sort(by[sort]);
    return list;
  }, [tracks, q, status, bpm, keyRef, sort]);

  const done = tracks.filter((t) => t.status === 'completado').length;

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="row wrap toolbar">
        <label className="search compact"><Search size={16} />
          <input value={q} placeholder="Filtrar por título, género, BPM o clave" onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {})} aria-label="Filtrar biblioteca" />
        </label>
        <div className="row wrap" style={{ gap: 6 }} role="group" aria-label="Estado de análisis">
          {STATUSES.map((s) => <button key={s.v} className={`chip ${status === s.v ? 'on' : ''}`} onClick={() => setStatus(s.v)}>{s.l}</button>)}
        </div>
        <select className="select" value={bpm} onChange={(e) => setBpm(e.target.value)} aria-label="Rango de BPM">
          <option value="todos">BPM: todos</option><option value="100-117">100–117</option><option value="118-126">118–126</option><option value="127-180">127 o más</option>
        </select>
        <select className="select" value={keyRef} onChange={(e) => setKeyRef(e.target.value)} aria-label="Compatibilidad tonal">
          <option value="todas">Clave: todas</option>{keys.map((k) => <option key={k} value={k}>Compatible con {k}</option>)}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Ordenar">
          <option value="added">Más recientes</option><option value="title">Título</option><option value="bpm">BPM</option><option value="energy">Energía</option>
        </select>
        <span className="grow" />
        <span className="small muted">{tracks.length} canciones · {done} analizadas</span>
      </div>

      <section className="card flush">
        {tracks.length === 0 ? (
          <EmptyState title="Tu biblioteca está vacía" text="Carga archivos MP3 o WAV para analizarlos." action={<button className="btn btn-primary" onClick={openUpload}><Upload size={16} />Cargar canciones</button>} />
        ) : rows.length === 0 ? (
          <EmptyState title="Sin resultados" text="Ninguna canción cumple los filtros actuales." action={<button className="btn btn-secondary" onClick={() => { setStatus('todos'); setBpm('todos'); setKeyRef('todas'); setParams({}); }}>Limpiar filtros</button>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Título</th><th>Género</th><th>BPM</th><th>Clave</th><th>Energía</th><th>Duración</th><th>Estado</th><th aria-label="Acciones" /></tr></thead>
              <tbody>
                {rows.map((t) => {
                  const a = t.analysis;
                  const go = () => t.status === 'completado' && nav(`/cancion/${t.id}`);
                  return (
                    <tr key={t.id} className={t.status === 'completado' ? 'clickable' : ''} onClick={go}>
                      <td>
                        <div className="row" style={{ gap: 12 }}>
                          <span className="art" style={{ ['--h' as string]: (parseInt(t.id.replace(/\D/g, '') || '1') * 47) % 360 }} />
                          <span className="col" style={{ gap: 0, minWidth: 0 }}>
                            {t.status === 'completado' ? <Link to={`/cancion/${t.id}`} className="strong ellipsis" onClick={(e) => e.stopPropagation()}>{t.title}</Link> : <strong className="ellipsis">{t.title}</strong>}
                            <span className="small muted ellipsis">{t.source === 'demo' ? 'Demo sintetizada' : t.fileName}</span>
                          </span>
                        </div>
                      </td>
                      <td className="secondary">{t.genre}</td>
                      <td className="data">{a ? a.bpm.toFixed(1) : <span className="skeleton" style={{ display: 'inline-block', width: 40, height: 12 }} />}</td>
                      <td>{a ? <Cam k={a.key.cam} /> : '—'}</td>
                      <td>{a ? <span className="row" style={{ gap: 8 }}><Bar value={a.energy} max={10} width={70} color={energyColor(a.energy)} /><span className="data secondary">{a.energy}/10</span></span> : '—'}</td>
                      <td className="data secondary">{a ? fmtTime(a.duration) : '—'}</td>
                      <td><span title={t.error}><StatusBadge status={t.status} label={t.status === 'error' ? t.error : undefined} /></span></td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {t.status === 'error' && t.source === 'local' && !/Formato|supera|vacío/.test(t.error ?? '') && <button className="btn btn-ghost icon-btn" title="Reintentar análisis" onClick={() => retry(t.id)}><RotateCcw size={14} /></button>}
                        {t.source === 'local' && <button className="btn btn-ghost icon-btn" title="Quitar de la biblioteca" onClick={() => remove(t.id)}><Trash2 size={14} /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
