import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Disc3, FlaskConical, LayoutDashboard, LogOut, Menu, Music, Search, Sparkles, Upload } from 'lucide-react';
import { useSession } from '../state/session';
import { useLibrary } from '../state/library';
import { UploadModal } from './UploadModal';
import { Badge } from './ui';

const NAV = [
  { group: 'Principal', items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }, { to: '/biblioteca', label: 'Biblioteca', icon: Music }] },
  { group: 'Mezcla', items: [{ to: '/recomendaciones', label: 'Recomendaciones', icon: Sparkles }, { to: '/consola', label: 'Live Console', icon: Disc3 }] },
  { group: 'Evaluación', items: [{ to: '/laboratorio', label: 'Laboratorio A/B', icon: FlaskConical }] },
];

const TITLES: Record<string, [string, string]> = {
  dashboard: ['Inicio', 'Dashboard'],
  biblioteca: ['Biblioteca', 'Biblioteca musical'],
  cancion: ['Biblioteca', 'Ficha de canción'],
  recomendaciones: ['Recomendaciones', 'Siguiente canción'],
  consola: ['Mezcla', 'Live Console'],
  laboratorio: ['Evaluación', 'Laboratorio de comparación'],
};

export function Logo() {
  return (
    <div className="logo">
      <span className="logo-mark" aria-hidden>{[8, 16, 12, 6].map((h, i) => <i key={i} style={{ height: h }} />)}</span>
      <span className="col" style={{ gap: 0 }}><strong>NEURA MIX</strong><span className="small muted">Mezcla explicable</span></span>
    </div>
  );
}

export function Layout() {
  const { user, logout } = useSession();
  const { tracks } = useLibrary();
  const [upload, setUpload] = useState(false);
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  const key = loc.pathname.split('/')[1] || 'dashboard';
  const [crumb, title] = TITLES[key] ?? ['', 'NEURA MIX'];
  const pending = tracks.filter((t) => t.status === 'pendiente' || t.status === 'en_proceso').length;

  return (
    <div className={`shell ${menu ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Navegación principal">
        <Logo />
        <nav className="col" style={{ gap: 20 }}>
          {NAV.map((g) => (
            <div key={g.group} className="col" style={{ gap: 4 }}>
              <span className="caps nav-group">{g.group}</span>
              {g.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className="nav-item" onClick={() => setMenu(false)}>
                  <Icon size={18} /><span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="grow" />
        <div className="inset col" style={{ gap: 8 }}>
          <Badge tone="ia">Modo demo</Badge>
          <span className="small secondary">Pistas demo sintetizadas y análisis en el navegador. El backend AWS aún no está conectado.</span>
        </div>
        <div className="row user">
          <span className="avatar">{(user?.name ?? 'U').slice(0, 2).toUpperCase()}</span>
          <span className="col grow" style={{ gap: 0 }}><strong className="ellipsis">{user?.name}</strong><span className="small muted">Sesión simulada</span></span>
          <button className="btn btn-ghost icon-btn" onClick={logout} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={16} /></button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="btn btn-ghost icon-btn menu-btn" onClick={() => setMenu((m) => !m)} aria-label="Abrir menú"><Menu size={18} /></button>
          <div className="col grow" style={{ gap: 0 }}>
            <span className="small muted">NEURA MIX / {crumb}</span>
            <h2>{title}</h2>
          </div>
          {pending > 0 && <span className="badge warn pulse">{pending} en análisis</span>}
          <label className="search">
            <Search size={16} />
            <input placeholder="Buscar canción, BPM o clave…" aria-label="Buscar" onKeyDown={(e) => {
              if (e.key === 'Enter') window.location.hash = `#/biblioteca?q=${encodeURIComponent((e.target as HTMLInputElement).value)}`;
            }} />
          </label>
          <button className="btn btn-primary" onClick={() => setUpload(true)}><Upload size={16} />Cargar canciones</button>
        </header>
        <main className="content"><Outlet context={{ openUpload: () => setUpload(true) }} /></main>
      </div>
      {upload && <UploadModal onClose={() => setUpload(false)} />}
    </div>
  );
}

export function PageGrid({ children, cols }: { children: ReactNode; cols: string }) {
  return <div className="grid" style={{ gridTemplateColumns: cols }}>{children}</div>;
}
