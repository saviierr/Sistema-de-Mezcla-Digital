import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Loader2, Minus, Play, Square } from 'lucide-react';
import { useLibrary } from '../state/library';
import { recommend, topOverlap, type Recommendation } from '../engine/recommend';
import { planTransition, renderTransition } from '../engine/mixer';
import { usePlayer } from '../engine/player';
import { votes, type Vote } from '../state/decisions';
import { Badge, Cam, EmptyState, Notice, StatCard, fmtNum } from '../components/ui';

type Slot = { variant: 'reglas' | 'reglas_ia'; rec: Recommendation; buffer: AudioBuffer | null };

/** Laboratorio de comparación (RF-12, RF-13): reglas frente a reglas + similitud de audio y prueba a ciegas. */
export function Lab() {
  const { tracks, getAudio } = useLibrary();
  const analyzed = tracks.filter((t) => t.status === 'completado' && t.analysis);
  const [fromId, setFromId] = useState('');
  // Por defecto, la primera canción en la que ambas variantes eligen una primera opción distinta.
  const firstDiff = useMemo(() => analyzed.find((t) => {
    const r = recommend(t, tracks, 'reglas').find((x) => !x.excluded);
    const i = recommend(t, tracks, 'reglas_ia').find((x) => !x.excluded);
    return r && i && r.track.id !== i.track.id;
  }), [analyzed, tracks]);
  const cur = analyzed.find((t) => t.id === fromId) ?? firstDiff ?? analyzed[0];
  const rules = useMemo(() => (cur ? recommend(cur, tracks, 'reglas') : []), [cur, tracks]);
  const ia = useMemo(() => (cur ? recommend(cur, tracks, 'reglas_ia') : []), [cur, tracks]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<Vote | null>(null);
  const [allVotes, setAllVotes] = useState(() => votes.list());
  const player = usePlayer();

  if (analyzed.length < 3) return <EmptyState title="El laboratorio necesita al menos 3 canciones analizadas" text="Espera a que termine el análisis de la biblioteca." action={<Link className="btn btn-secondary" to="/biblioteca">Ver biblioteca</Link>} />;
  if (!cur) return null;

  const okR = rules.filter((r) => !r.excluded).slice(0, 5);
  const okI = ia.filter((r) => !r.excluded).slice(0, 5);
  const posR = new Map(okR.map((r, i) => [r.track.id, i]));
  const changed = okI.filter((r, i) => posR.get(r.track.id) !== i).length;
  const sameTop = okR[0]?.track.id === okI[0]?.track.id;
  const tallyIa = allVotes.filter((v) => v.preferred === 'reglas_ia').length;

  const prepare = async () => {
    if (!okR[0] || !okI[0] || sameTop) return;
    setBusy(true); setRevealed(null); player.stop();
    await new Promise((r) => setTimeout(r, 30));
    const aAudio = getAudio(cur.id)!;
    const pairs: Slot[] = [];
    for (const [variant, rec] of [['reglas', okR[0]], ['reglas_ia', okI[0]]] as const) {
      const plan = planTransition(cur.analysis!, rec.track.analysis!, 16);
      pairs.push({ variant, rec, buffer: await renderTransition(aAudio, getAudio(rec.track.id)!, plan) });
    }
    setSlots(Math.random() < 0.5 ? pairs : [pairs[1], pairs[0]]);
    setBusy(false);
  };
  const listen = (i: number) => {
    if (playing === i && player.playing) { player.stop(); setPlaying(null); return; }
    const b = slots?.[i].buffer; if (!b) return;
    player.play(b, 0); setPlaying(i);
  };
  const vote = (i: number) => {
    if (!slots) return;
    player.stop();
    const v: Vote = { at: Date.now(), fromTitle: cur.title, rulesTitle: okR[0].track.title, iaTitle: okI[0].track.title, preferred: slots[i].variant };
    votes.add(v); setAllVotes(votes.list()); setRevealed(v);
  };

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="row wrap">
        <span className="caps">Canción de partida</span>
        <select className="select" value={cur.id} onChange={(e) => { setFromId(e.target.value); setSlots(null); setRevealed(null); player.stop(); }} aria-label="Canción de partida">
          {analyzed.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <span className="data muted">{cur.analysis!.bpm} BPM</span><Cam k={cur.analysis!.key.cam} />
      </div>
      <div className="grid stats-grid">
        <StatCard label="Coincidencia top 3" value={`${topOverlap(rules, ia)} / 3`} detail="Canciones compartidas por ambas variantes" />
        <StatCard label="Posiciones que cambian" value={`${changed} / ${okI.length}`} detail="Al añadir la similitud de audio" />
        <StatCard label="Primera opción" value={sameTop ? 'Igual' : 'Distinta'} detail={sameTop ? 'La similitud no cambia la mejor opción' : 'La similitud cambia la mejor opción'} />
        <StatCard label="Votos a ciegas" value={allVotes.length} detail={allVotes.length ? `${Math.round((tallyIa / allVotes.length) * 100)} % prefiere reglas + similitud` : 'Sin votos aún'} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <RankColumn title="Solo reglas" tone="rules" list={okR} other={null} />
        <RankColumn title="Reglas + similitud de audio" tone="ia" list={okI} other={posR} />
      </div>
      <section className="card">
        <div className="row"><h3 className="grow">Prueba a ciegas</h3><Badge tone="info">RF-13</Badge></div>
        <p className="small secondary">Escucha dos transiciones desde “{cur.title}”. Una usa la mejor opción por reglas y la otra la mejor con similitud de audio; el orden es aleatorio y la variante se revela después del voto.</p>
        {sameTop ? <Notice>Para esta canción ambas variantes eligen la misma siguiente canción, así que no hay nada que comparar. Prueba con otra canción de partida.</Notice> : !slots ? (
          <div><button className="btn btn-primary" onClick={prepare} disabled={busy}>{busy ? <Loader2 size={16} className="spin" /> : <Play size={16} />}{busy ? 'Generando transiciones…' : 'Preparar comparación'}</button></div>
        ) : (
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {slots.map((s, i) => (
              <div key={i} className="inset col" style={{ gap: 10 }}>
                <strong>Transición {i + 1}</strong>
                {revealed ? <span className="small">{s.variant === 'reglas' ? 'Solo reglas' : 'Reglas + similitud'} · {s.rec.track.title}</span> : <span className="small muted">Variante oculta</span>}
                <div className="row">
                  <button className="btn btn-secondary" onClick={() => listen(i)}>{playing === i && player.playing ? <Square size={14} /> : <Play size={14} />}{playing === i && player.playing ? 'Detener' : 'Escuchar'}</button>
                  {!revealed && <button className="btn btn-primary" onClick={() => vote(i)}>Prefiero esta</button>}
                </div>
              </div>
            ))}
          </div>
        )}
        {revealed && <div className="notice" role="status">Voto registrado: preferiste la variante “{revealed.preferred === 'reglas' ? 'solo reglas' : 'reglas + similitud'}”. <button className="btn btn-ghost btn-sm" onClick={() => { setSlots(null); setRevealed(null); }}>Nueva comparación</button></div>}
        <p className="small muted">Prototipo: los votos se guardan en este navegador. En la versión final se registran con POST /votes en DynamoDB y se analizan con la prueba binomial definida en el plan de pruebas.</p>
      </section>
    </div>
  );
}

function RankColumn({ title, tone, list, other }: { title: string; tone: 'rules' | 'ia'; list: Recommendation[]; other: Map<string, number> | null }) {
  return (
    <section className="card tight">
      <div className="row"><h3 className="grow">{title}</h3><Badge tone={tone}>{tone === 'rules' ? 'Reglas' : 'Reglas + IA'}</Badge></div>
      <ol className="col rank">
        {list.map((r, i) => {
          const prev = other?.get(r.track.id);
          const delta = prev == null ? null : prev - i;
          return (
            <li key={r.track.id} className="row">
              <span className="data muted">#{i + 1}</span>
              <span className="grow ellipsis"><strong>{r.track.title}</strong></span>
              <Cam k={r.track.analysis!.key.cam} />
              {r.similarity != null && <span className="data" style={{ color: 'var(--accent-ia)' }}>{fmtNum(r.similarity, 2)}</span>}
              <span className="data">{Math.round(r.score)}</span>
              {other && (delta == null ? <span className="badge ia">nueva</span> : delta > 0 ? <ArrowUp size={14} color="var(--state-ok)" /> : delta < 0 ? <ArrowDown size={14} color="var(--state-error)" /> : <Minus size={14} className="muted" />)}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
