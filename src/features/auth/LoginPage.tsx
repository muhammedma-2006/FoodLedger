import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, LogIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { validateLoginInput } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';
import { GoogleAuthButton } from './GoogleAuthButton';
import { PasswordInput } from './PasswordInput';

export function LoginPage() {
  const { login, loginWithGoogle, isConfigured, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as {
    from?: { pathname?: string; search?: string };
    message?: string;
    oauthError?: string;
  } | null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(state?.oauthError ?? null);
  const [submitting, setSubmitting] = useState(false);

  const destination = state?.from?.pathname
    ? `${state.from.pathname}${state.from.search ?? ''}`
    : '/';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    clearAuthError();
    setSubmitError(null);

    const validation = validateLoginInput({ email, password });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(destination, { replace: true });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setSubmitting(false);
    }
  };

  const displayError = submitError || authError;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your FoodLedger meal plan, expenses, and budgets."
    >
      {state?.message && (
        <div
          role="status"
          className="rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: 'var(--accent-muted)',
            borderColor: 'color-mix(in srgb, var(--accent-primary) 40%, transparent)',
            color: 'var(--accent-primary)',
          }}
        >
          {state.message}
        </div>
      )}

      {displayError && (
        <div
          role="alert"
          className="rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: 'var(--danger-muted)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          {displayError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium">
            Email Address <span aria-hidden="true">*</span>
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            required
            autoFocus
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            className="fl-input"
          />
          {fieldErrors.email && (
            <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <PasswordInput
            id="login-password"
            name="password"
            label="Password"
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
            }}
            autoComplete="current-password"
            error={fieldErrors.password}
          />
          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--accent-primary)' }}
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || !isConfigured}
          className="fl-btn fl-btn-primary w-full"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
        </button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t" style={{ borderColor: 'var(--border-color)' }} />
        <span className="mx-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
          or
        </span>
        <div className="flex-grow border-t" style={{ borderColor: 'var(--border-color)' }} />
      </div>

      <GoogleAuthButton
        onClick={() => void handleGoogleLogin()}
        disabled={submitting || !isConfigured}
      />

      <p className="text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
        Don&apos;t have a FoodLedger account?{' '}
        <Link to="/signup" className="font-semibold hover:underline" style={{ color: 'var(--accent-primary)' }}>
          Create one
        </Link>
      </p>
    </AuthLayout>
  );
}
