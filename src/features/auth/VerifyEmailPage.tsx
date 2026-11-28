import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { validateEmail } from '../../utils/validation';
import { AuthLayout } from './AuthLayout';

type VerifyStatus = 'pending' | 'verifying' | 'verified' | 'failed' | 'expired';

export function VerifyEmailPage() {
  const { session, resendVerification, isConfigured } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const state = location.state as { email?: string; fromSignup?: boolean } | null;

  const [email, setEmail] = useState(state?.email ?? '');
  const [status, setStatus] = useState<VerifyStatus>('pending');
  const [message, setMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));

    const errCode = searchParams.get('error_code') || hashParams.get('error_code');
    const errDesc =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');

    if (errDesc) {
      const decoded = decodeURIComponent(errDesc.replace(/\+/g, ' '));
      const isExpired =
        errCode === 'otp_expired' || decoded.toLowerCase().includes('expired');
      setStatus(isExpired ? 'expired' : 'failed');
      setMessage(decoded);
      return;
    }

    const tokenHash = searchParams.get('token_hash');
    const type = searchParams.get('type') as 'signup' | 'email' | 'email_change' | null;
    const code = searchParams.get('code');

    if (tokenHash && type && supabase) {
      setStatus('verifying');
      supabase.auth
        .verifyOtp({ token_hash: tokenHash, type })
        .then(({ error }) => {
          if (error) {
            const expired = error.message.toLowerCase().includes('expired');
            setStatus(expired ? 'expired' : 'failed');
            setMessage(error.message);
          } else {
            setStatus('verified');
            setMessage('Your email address has been verified.');
          }
        });
      return;
    }

    if (code && supabase) {
      setStatus('verifying');
      supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error }) => {
          if (error) {
            setStatus(error.message.toLowerCase().includes('expired') ? 'expired' : 'failed');
            setMessage(error.message);
          } else {
            setStatus('verified');
            setMessage('Email verified and session established.');
          }
        });
      return;
    }

    if (session) {
      setStatus('verified');
    }
  }, [location.search, location.hash, session]);

  const handleResend = async () => {
    if (resending) return;
    const emailErr = validateEmail(email);
    if (emailErr) {
      setMessage(emailErr);
      return;
    }
    setResending(true);
    setResendSuccess(null);
    try {
      await resendVerification(email);
      setResendSuccess(`A fresh verification link was sent to ${email.trim()}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title={
        status === 'verified'
          ? 'Email verified'
          : status === 'expired'
            ? 'Verification link expired'
            : status === 'failed'
              ? 'Verification failed'
              : 'Verify your email'
      }
      subtitle="Email verification protects your FoodLedger account and personal financial records."
    >
      {status === 'verifying' && (
        <div className="flex items-center justify-center gap-2 py-8 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Confirming your verification link...</span>
        </div>
      )}

      {status === 'verified' && (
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
              <div className="font-semibold">Your email is verified</div>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-primary)' }}>
                {message ?? 'Your FoodLedger account is ready with your ₹7,850 weekly budget and 7-day meal plan.'}
              </p>
            </div>
          </div>

          {session ? (
            <button
              type="button"
              onClick={() => navigate('/', { replace: true })}
              className="fl-btn fl-btn-primary w-full"
            >
              Continue to Dashboard
            </button>
          ) : (
            <Link to="/login" className="fl-btn fl-btn-primary w-full">
              Sign In to FoodLedger
            </Link>
          )}
        </div>
      )}

      {(status === 'pending' || status === 'failed' || status === 'expired') && (
        <div className="space-y-4">
          {(status === 'failed' || status === 'expired') && message && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
              style={{
                backgroundColor: 'var(--danger-muted)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {status === 'pending' && (
            <div
              className="flex items-start gap-3 rounded-xl border p-4 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              <MailCheck className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <div>
                We sent a verification link{email ? ` to ${email}` : ''}. Click the link in your inbox to activate your account.
              </div>
            </div>
          )}

          {resendSuccess && (
            <div
              role="status"
              className="rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--accent-muted)',
                borderColor: 'color-mix(in srgb, var(--accent-primary) 40%, transparent)',
                color: 'var(--accent-primary)',
              }}
            >
              {resendSuccess}
            </div>
          )}

          <div>
            <label htmlFor="verify-email-input" className="mb-1.5 block text-sm font-medium">
              Email Address
            </label>
            <input
              id="verify-email-input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="fl-input"
            />
          </div>

          <button
            type="button"
            disabled={resending || !isConfigured}
            onClick={() => void handleResend()}
            className="fl-btn fl-btn-secondary w-full"
          >
            {resending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{resending ? 'Sending...' : 'Resend Verification Email'}</span>
          </button>

          <p className="text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
            Already verified?{' '}
            <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--accent-primary)' }}>
              Sign in
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
