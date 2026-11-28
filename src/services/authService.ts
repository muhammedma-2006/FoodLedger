import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabase';

export interface SignupResult {
  user: User | null;
  session: Session | null;
  requiresEmailVerification: boolean;
}

export function normalizeAuthError(error: unknown): string {
  if (!error) return 'An unexpected authentication error occurred.';
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);

  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network connection unavailable. Please check your internet connection.';
  }
  if (lower.includes('expired') || lower.includes('otp_expired')) {
    return 'This verification or recovery link has expired. Please request a new one.';
  }
  return message;
}

export async function signUpWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<SignupResult> {
  const client = getSupabaseClient();
  const redirectTo = `${window.location.origin}/verify-email`;

  const { data, error } = await client.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: params.fullName.trim(),
      },
    },
  });

  if (error) {
    throw new Error(normalizeAuthError(error));
  }

  // Supabase returns an empty identities array when email already exists and confirmation is enabled
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('An account with this email already exists. Please sign in or reset your password.');
  }

  return {
    user: data.user,
    session: data.session,
    requiresEmailVerification: !data.session,
  };
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<{ user: User; session: Session }> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.password,
  });

  if (error) {
    throw new Error(normalizeAuthError(error));
  }
  if (!data.user || !data.session) {
    throw new Error('Unable to establish an authenticated session.');
  }

  return { user: data.user, session: data.session };
}

export async function signInWithGoogleOAuth(): Promise<void> {
  const client = getSupabaseClient();
  const redirectTo = `${window.location.origin}/auth/callback`;

  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    throw new Error(normalizeAuthError(error));
  }
}

export async function signOutAccount(): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(normalizeAuthError(error));
  }
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const client = getSupabaseClient();
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) {
    throw new Error(normalizeAuthError(error));
  }
}

export async function updateAccountPassword(newPassword: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.updateUser({
    password: newPassword,
  });
  if (error) {
    throw new Error(normalizeAuthError(error));
  }
}

export async function updateAccountEmail(newEmail: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.updateUser(
    { email: newEmail.trim() },
    { emailRedirectTo: `${window.location.origin}/verify-email` }
  );
  if (error) {
    throw new Error(normalizeAuthError(error));
  }
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: `${window.location.origin}/verify-email`,
    },
  });
  if (error) {
    throw new Error(normalizeAuthError(error));
  }
}
