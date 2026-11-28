import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { validatePasswordResetInput } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';
import { PasswordInput } from './PasswordInput';

export function ResetPasswordPage() {
  const { session, loading, updatePassword, logout, isConfigured } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
    const errDesc =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');

    if (errDesc) {
      setLinkError(decodeURIComponent(errDesc.replace(/\+/g, ' ')));
      return;
    }

    const code = searchParams.get('code');
    if (code && supabase) {
      supabase.auth.exchangeCodeForSession(code).catch((err) => {
        setLinkError(
          err instanceof Error ? err.message : 'Recovery link is invalid or has expired.'
        );
      });
    }
  }, [location.search, location.hash]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitError(null);
    const validation = validatePasswordResetInput({ password, confirmPassword });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await updatePassword(password);
      await logout();
      navigate('/login', {
        replace: true,
        state: { message: 'Password updated successfully. Please sign in with your new password.' },
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your FoodLedger account."
    >
      {linkError ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border p-4 text-xs"
            style={{
              backgroundColor: 'var(--danger-muted)',
              borderColor: 'var(--danger)',
              color: 'var(--danger)',
            }}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">Recovery link expired or invalid</div>
              <p className="mt-1">{linkError}</p>
            </div>
          </div>
          <Link to="/forgot-password" className="fl-btn fl-btn-primary w-full">
            Request a New Reset Link
          </Link>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Validating recovery session...</span>
        </div>
      ) : !session ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-xl border p-4 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--warning-muted)',
              borderColor: 'var(--warning)',
              color: 'var(--warning)',
            }}
          >
            No active recovery session was found. Open the password reset link sent to your email, or request a new recovery link.
          </div>
          <Link to="/forgot-password" className="fl-btn fl-btn-primary w-full">
            Request Password Reset Link
          </Link>
        </div>
      ) : (
        <>
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--danger-muted)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              {submitError}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <PasswordInput
              id="reset-password"
              name="password"
              label="New Password"
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
              }}
              autoComplete="new-password"
              helperText="Minimum 8 characters with uppercase, lowercase, and a number."
              error={fieldErrors.password}
            />

            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(val) => {
                setConfirmPassword(val);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }
              }}
              autoComplete="new-password"
              error={fieldErrors.confirmPassword}
            />

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="fl-btn fl-btn-primary w-full"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>{submitting ? 'Updating password...' : 'Update Password'}</span>
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
