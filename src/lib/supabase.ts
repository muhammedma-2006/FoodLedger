import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  '';

export function createSafeSupabaseClient(url: string, key: string): {
  client: SupabaseClient | null;
  error: string | null;
} {
  if (!url && !key) {
    return { client: null, error: null };
  }

  let parsed: URL | null = null;
  try {
    parsed = url ? new URL(url) : null;
  } catch {
    parsed = null;
  }

  if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
    const hint = url.startsWith('sb_')
      ? ' It looks like a publishable key was placed in VITE_SUPABASE_URL — move it to VITE_SUPABASE_ANON_KEY and put your https://<project-ref>.supabase.co Project URL in VITE_SUPABASE_URL.'
      : '';
    return {
      client: null,
      error: `VITE_SUPABASE_URL must be a valid https://... Project URL.${hint}`,
    };
  }

  if (parsed.hostname === 'supabase.com' || parsed.pathname.startsWith('/dashboard')) {
    const match = parsed.pathname.match(/\/project\/([a-z0-9]+)/i);
    const suggestion = match ? `https://${match[1]}.supabase.co` : 'https://<project-ref>.supabase.co';
    return {
      client: null,
      error: `VITE_SUPABASE_URL is set to a Supabase Dashboard page URL. Use your Project API URL instead: ${suggestion}`,
    };
  }

  if (parsed.pathname && parsed.pathname !== '/') {
    return {
      client: null,
      error: `VITE_SUPABASE_URL must be your base Project URL with no extra path (use ${parsed.origin} instead of ${url}).`,
    };
  }

  if (!key) {
    return {
      client: null,
      error: 'VITE_SUPABASE_ANON_KEY is missing. Add your Supabase publishable/anon key to .env.',
    };
  }

  try {
    const cleanUrl = parsed.origin;
    const client = createClient(cleanUrl, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
    return { client, error: null };
  } catch (err) {
    return {
      client: null,
      error: err instanceof Error ? err.message : 'Invalid Supabase configuration.',
    };
  }
}

const initResult = createSafeSupabaseClient(rawUrl, rawKey);

export const supabase: SupabaseClient | null = initResult.client;
export const supabaseConfigError: string | null = initResult.error;
export const isSupabaseConfigured = Boolean(supabase);

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ??
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
    );
  }
  return supabase;
}
