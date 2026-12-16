import { useEffect, useRef, useState } from 'react';
import { Check, Upload, X } from 'lucide-react';
import { MAX_MB, useLibrary, validateFile } from '../state/library';

interface Item { name: string; size: number; error: string | null }

/** Carga de canciones (RF-02). Valida formato y tamaño antes de encolar el análisis. */
export function UploadModal({ onClose }: { onClose: () => void }) {
  const { addFiles } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [license, setLicense] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const items: Item[] = files.map((f) => ({ name: f.name, size: f.size, error: validateFile(f) }));
  const valid = items.filter((i) => !i.error).length;
  const pick = (list: FileList | null) => list && setFiles((f) => [...f, ...Array.from(list)]);

  const submit = () => {
    const r = addFiles(files);
    setDone(`${r.accepted} ${r.accepted === 1 ? 'canción enviada' : 'canciones enviadas'} al análisis${r.rejected.length ? ` · ${r.rejected.length} rechazada(s)` : ''}.`);
    setFiles([]);
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="up-title">
        <div className="row">
          <h2 id="up-title" className="grow">Cargar canciones</h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <p className="secondary">Formatos admitidos: MP3 y WAV, hasta {MAX_MB} MB. Usa solo música libre de derechos o Creative Commons.</p>
        <button
          className={`dropzone ${drag ? 'drag' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
        >
          <Upload size={28} />
          <strong>Arrastra tus archivos aquí</strong>
          <span className="small secondary">o haz clic para seleccionarlos</span>
        </button>
        <input ref={input} type="file" multiple hidden accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
        {items.length > 0 && (
          <ul className="file-list">
            {items.map((i, k) => (
              <li key={k} className="inset row">
                <span className="grow ellipsis"><strong>{i.name}</strong> <span className="small muted">{(i.size / 1024 / 1024).toFixed(1)} MB</span></span>
                {i.error ? <span className="badge error">{i.error}</span> : <span className="badge info">Listo para subir</span>}
                <button className="btn btn-ghost icon-btn" aria-label={`Quitar ${i.name}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== k))}><X size={14} /></button>
              </li>
            ))}
          </ul>
        )}
        {done && <div className="notice" role="status"><Check size={14} /><span>{done} Puedes seguir el estado en la biblioteca.</span></div>}
        <label className="row small secondary" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={license} onChange={(e) => setLicense(e.target.checked)} />
          Confirmo que las canciones tienen licencia libre o Creative Commons (RNF-14)
        </label>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>{done ? 'Cerrar' : 'Cancelar'}</button>
          <button className="btn btn-primary" disabled={!license || files.length === 0} onClick={submit}>
            Subir y analizar{valid ? ` (${valid})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
