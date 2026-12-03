import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getSession, type Role } from '../lib/api';

export default function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const session = getSession();
  const location = useLocation();
  if (!session) return <Navigate to="/login" state={{ from: location }} replace />;
  if (roles && !roles.includes(session.user.role)) return <Navigate to="/" replace />;
  return children;
}
