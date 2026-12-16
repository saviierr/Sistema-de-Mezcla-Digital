import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider, useSession } from './state/session';
import { LibraryProvider } from './state/library';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Library } from './pages/Library';
import { SongDetail } from './pages/SongDetail';
import { Recommendations } from './pages/Recommendations';
import { LiveConsole } from './pages/LiveConsole';
import { Lab } from './pages/Lab';
import { NotFound } from './pages/NotFound';

function RequireSession({ children }: { children: ReactNode }) {
  const { user } = useSession();
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

export function App() {
  return (
    <SessionProvider>
      <LibraryProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireSession><Layout /></RequireSession>}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/biblioteca" element={<Library />} />
              <Route path="/cancion/:id" element={<SongDetail />} />
              <Route path="/recomendaciones" element={<Recommendations />} />
              <Route path="/consola" element={<LiveConsole />} />
              <Route path="/laboratorio" element={<Lab />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </HashRouter>
      </LibraryProvider>
    </SessionProvider>
  );
}
