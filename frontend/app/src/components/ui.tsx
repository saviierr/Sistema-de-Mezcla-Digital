import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Info } from 'lucide-react';
import type { AnalysisStatus } from '../engine/types';

const STATUS: Record<AnalysisStatus, { cls: string; text: string }> = {
  completado: { cls: 'ok', text: 'Completado' },
  en_proceso: { cls: 'warn pulse', text: 'Analizando' },
  pendiente: { cls: 'info', text: 'En cola' },
  error: { cls: 'error', text: 'Error' },
};

export function StatusBadge({ status, label }: { status: AnalysisStatus; label?: string }) {
  const s = STATUS[status];
  return <span className={`badge ${s.cls}`}>{label ?? s.text}</span>;
}

export function Badge({ tone, children }: { tone: 'ok' | 'warn' | 'info' | 'error' | 'ia' | 'rules'; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Cam({ k }: { k: string }) {
  return <span className="cam" title="Notación Camelot">{k}</span>;
}

export function StatCard({ label, value, detail, loading }: { label: string; value: ReactNode; detail?: ReactNode; loading?: boolean }) {
  return (
    <div className="card tight stat">
      <span className="caps">{label}</span>
      {loading ? <div className="skeleton" style={{ height: 32, width: 80 }} /> : <span className="data-lg">{value}</span>}
      {detail && <span className="small secondary">{detail}</span>}
    </div>
  );
}

export function Bar({ value, max = 1, color = 'var(--accent-brand)', width = 120 }: { value: number; max?: number; color?: string; width?: number | string }) {
  const p = Math.max(0, Math.min(1, value / max)) * 100;
  return <span className="bar" style={{ width }}><i style={{ width: `${p}%`, ['--c' as string]: color }} /></span>;
}

export function energyColor(e: number) {
  return e >= 8 ? 'var(--energy-high)' : e >= 5 ? 'var(--energy-mid)' : 'var(--energy-low)';
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="state-view">
      <Inbox size={28} />
      <h3>{title}</h3>
      <p className="secondary">{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="state-view error">
      <AlertTriangle size={28} />
      <h3>{title}</h3>
      <p className="secondary">{text}</p>
      {action}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="notice"><Info size={14} /><span>{children}</span></div>;
}

export const fmtTime = (s: number) => {
  const v = Math.max(0, s);
  return `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
};
export const fmtNum = (v: number, d = 1) => v.toFixed(d).replace('.', ',');
