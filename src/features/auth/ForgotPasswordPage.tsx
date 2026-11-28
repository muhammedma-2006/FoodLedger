import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { validateEmail } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const { sendPasswordReset, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email address to receive a secure password recovery link."
    >
      {sent ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border p-4 text-sm"
            style={{
              backgroundColor: 'var(--accent-muted)',
              borderColor: 'color-mix(in srgb, var(--accent-primary) 40%, transparent)',
              color: 'var(--accent-primary)',
            }}
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <div className="font-semibold">Recovery email sent</div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                If an account exists for <strong>{email}</strong>, we have sent a password reset link. Open the link in your email to choose a new password.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSent(false)}
              className="fl-btn fl-btn-secondary text-xs"
            >
              Try a different email
            </button>
            <Link to="/login" className="fl-btn fl-btn-primary text-xs">
              Back to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className="rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--danger-muted)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium">
                Email Address <span aria-hidden="true">*</span>
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                className="fl-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="fl-btn fl-btn-primary w-full"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              <span>{submitting ? 'Sending link...' : 'Send Reset Link'}</span>
            </button>
          </form>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </>
      )}
    </AuthLayout>
  );
}
