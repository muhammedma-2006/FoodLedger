import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function AuthInitializingScreen() {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6"
      style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-primary)' }}
      aria-busy="true"
      aria-label="Restoring session"
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl border animate-pulse"
        style={{
          backgroundColor: 'var(--accent-muted)',
          borderColor: 'color-mix(in srgb, var(--accent-primary) 40%, transparent)',
          color: 'var(--accent-primary)',
        }}
      >
        <UtensilsCrossed className="h-6 w-6" />
      </div>
      <div className="text-center">
        <div className="text-base font-semibold">FoodLedger</div>
        <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          Verifying your session...
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthInitializingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
