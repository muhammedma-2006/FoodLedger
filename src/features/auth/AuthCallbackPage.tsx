import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { AuthLayout } from './AuthLayout';

export function AuthCallbackPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));

    const oauthErr =
      searchParams.get('error') || hashParams.get('error');
    const oauthErrDesc =
      searchParams.get('error_description') || hashParams.get('error_description');

    if (oauthErr || oauthErrDesc) {
      const msg =
        oauthErr === 'access_denied'
          ? 'Google sign-in was cancelled. You can try again anytime.'
          : decodeURIComponent((oauthErrDesc || oauthErr || 'Authentication cancelled').replace(/\+/g, ' '));
      setError(msg);
      return;
    }

    const code = searchParams.get('code');
    if (code && supabase) {
      supabase.auth.exchangeCodeForSession(code).then(({ error: exchangeErr }) => {
        if (exchangeErr) {
          setError(exchangeErr.message);
        }
      });
    }
  }, [location.search, location.hash]);

  useEffect(() => {
    if (!loading && user && !error) {
      navigate('/', { replace: true });
    }
  }, [loading, user, error, navigate]);

  return (
    <AuthLayout
      title={error ? 'Authentication did not complete' : 'Completing sign-in'}
      subtitle="Connecting your Google account securely to FoodLedger."
    >
      {error ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border p-4 text-xs"
            style={{
              backgroundColor: 'var(--danger-muted)',
              borderColor: 'var(--danger)',
              color: 'var(--danger)',
            }}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Link to="/login" className="fl-btn fl-btn-primary w-full">
            Return to Sign In
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent-primary)' }} />
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Finalizing your session and loading your FoodLedger data...
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
