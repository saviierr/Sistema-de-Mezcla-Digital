import { Link } from 'react-router-dom';
import { ErrorState } from '../components/ui';

export function NotFound() {
  return <ErrorState title="Página no encontrada" text="La ruta no existe en NEURA MIX." action={<Link className="btn btn-secondary" to="/dashboard">Volver al dashboard</Link>} />;
}
