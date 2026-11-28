import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { validateSignupInput } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';
import { GoogleAuthButton } from './GoogleAuthButton';
import { PasswordInput } from './PasswordInput';

export function SignupPage() {
  const { signup, loginWithGoogle, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitError(null);
    const validation = validateSignupInput({ fullName, email, password, confirmPassword });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await signup(fullName, email, password);
      if (result.requiresEmailVerification) {
        navigate('/verify-email', {
          replace: true,
          state: { email: email.trim(), fromSignup: true },
        });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Google sign-up failed.');
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start with a ₹7,850 weekly budget and your 7-day meal plan preconfigured."
    >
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
        <div>
          <label htmlFor="signup-name" className="mb-1.5 block text-sm font-medium">
            Full Name <span aria-hidden="true">*</span>
          </label>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            required
            autoFocus
            autoComplete="name"
            placeholder="e.g., Muhammed"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
            }}
            aria-invalid={Boolean(fieldErrors.fullName)}
            className="fl-input"
          />
          {fieldErrors.fullName && (
            <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-sm font-medium">
            Email Address <span aria-hidden="true">*</span>
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            required
            autoComplete="email"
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

        <PasswordInput
          id="signup-password"
          name="password"
          label="Password"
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
          id="signup-confirm-password"
          name="confirmPassword"
          label="Confirm Password"
          value={confirmPassword}
          onChange={(val) => {
            setConfirmPassword(val);
            if (fieldErrors.confirmPassword) setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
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
            <UserPlus className="h-4 w-4" />
          )}
          <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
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
        onClick={() => void handleGoogleSignup()}
        disabled={submitting || !isConfigured}
        label="Sign up with Google"
      />

      <p className="text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
        Already have an account?{' '}
        <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--accent-primary)' }}>
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
