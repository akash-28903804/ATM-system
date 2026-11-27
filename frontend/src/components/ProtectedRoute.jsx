import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ requireAtm = false }) {
  const { user, atmSession, ready } = useAuth();
  if (!ready) return <div className="auth-loading"><span className="spinner spinner-dark" /> Checking your secure session…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (requireAtm && !atmSession) return <Navigate to="/atm/verify-mobile" replace />;
  return <Outlet />;
}
