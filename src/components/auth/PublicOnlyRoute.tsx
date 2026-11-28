import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { AuthInitializingScreen } from './ProtectedRoute';

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthInitializingScreen />;
  }

  if (user) {
    const state = location.state as { from?: { pathname?: string; search?: string } } | null;
    const destination = state?.from?.pathname
      ? `${state.from.pathname}${state.from.search ?? ''}`
      : '/';
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
}
