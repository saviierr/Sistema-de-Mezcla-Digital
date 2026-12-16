import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../state/session';
import { Logo } from '../components/Layout';
import { Notice } from '../components/ui';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Inicio de sesión (RF-01). Prototipo: validación local y sesión simulada; versión final con Amazon Cognito. */
export function Login() {
  const { user, login } = useSession();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState<{ email?: string; pass?: string }>({});
  if (user) return <Navigate to="/dashboard" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (!EMAIL.test(email)) next.email = 'Escribe un correo válido';
    if (pass.length < 8) next.pass = 'La contraseña debe tener al menos 8 caracteres';
    setErr(next);
    if (Object.keys(next).length) return;
    login(email.trim());
    nav('/dashboard');
  };

  return (
    <div className="login">
      <section className="login-brand">
        <Logo />
        <div className="col" style={{ gap: 20, maxWidth: 520 }}>
          <h1>Mezcla musical que explica cada decisión.</h1>
          <p className="secondary">Analiza tu biblioteca, recibe la siguiente canción compatible con sus razones y compara las reglas musicales frente a la similitud de audio.</p>
          <div className="login-wave" aria-hidden>{Array.from({ length: 90 }, (_, i) => <i key={i} style={{ height: `${18 + 70 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11))}%` }} />)}</div>
          <ul className="col login-feats">
            <li><i style={{ background: 'var(--deck-a)' }} />BPM, tonalidad Camelot, energía y estructura</li>
            <li><i style={{ background: 'var(--accent-rules)' }} />Ranking con criterios visibles</li>
            <li><i style={{ background: 'var(--accent-ia)' }} />Comparación reglas vs reglas + similitud de audio</li>
          </ul>
        </div>
        <span className="small muted">Proyecto integrador 7.º ciclo · UIDE</span>
      </section>
      <section className="login-form">
        <form className="col" style={{ gap: 18, width: 380 }} onSubmit={submit} noValidate>
          <div className="col" style={{ gap: 4 }}><h2>Iniciar sesión</h2><p className="secondary">Accede a tu biblioteca musical.</p></div>
          <label className="field"><span className="small secondary">Correo electrónico</span>
            <input className={`input ${err.email ? 'error' : ''}`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="equipo@uide.edu.ec" autoComplete="email" />
            {err.email && <span className="small" style={{ color: 'var(--state-error)' }}>{err.email}</span>}
          </label>
          <label className="field"><span className="small secondary">Contraseña</span>
            <input className={`input ${err.pass ? 'error' : ''}`} type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Mínimo 8 caracteres" autoComplete="current-password" />
            {err.pass && <span className="small" style={{ color: 'var(--state-error)' }}>{err.pass}</span>}
          </label>
          <button className="btn btn-primary" type="submit">Entrar</button>
          <Notice>Acceso simulado en el prototipo local: no se envían datos a ningún servidor. En la versión final el registro e inicio de sesión los gestiona Amazon Cognito.</Notice>
        </form>
      </section>
    </div>
  );
}
