/**
 * Sesión SIMULADA del prototipo local. En la versión final la autenticación la
 * realiza Amazon Cognito (RF-01) y la API exige el token JWT.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';

interface Session { email: string; name: string }
interface SessionValue { user: Session | null; login: (email: string) => void; logout: () => void }

const Ctx = createContext<SessionValue | null>(null);
const KEY = 'neuramix.session';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Session | null>(() => {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  });
  const login = (email: string) => {
    const name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const s = { email, name };
    sessionStorage.setItem(KEY, JSON.stringify(s));
    setUser(s);
  };
  const logout = () => { sessionStorage.removeItem(KEY); setUser(null); };
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession debe usarse dentro de SessionProvider');
  return v;
}
