import { describe, expect, it } from 'vitest';
import { createSafeSupabaseClient } from '../lib/supabase';

describe('createSafeSupabaseClient', () => {
  it('returns helpful error instead of throwing when publishable key is placed in VITE_SUPABASE_URL', () => {
    const result = createSafeSupabaseClient('sb_publishable_example', 'some_value');
    expect(result.client).toBeNull();
    expect(result.error).toContain('VITE_SUPABASE_URL must be a valid https://... Project URL');
    expect(result.error).toContain('move it to VITE_SUPABASE_ANON_KEY');
  });

  it('detects Supabase Dashboard URL and suggests the API Project URL', () => {
    const result = createSafeSupabaseClient(
      'https://supabase.com/dashboard/project/abcdefghijkl/settings/api',
      'sb_publishable_example'
    );
    expect(result.client).toBeNull();
    expect(result.error).toContain('https://abcdefghijkl.supabase.co');
  });

  it('rejects project URLs that include an extra path like /auth/v1 or /rest/v1', () => {
    const result = createSafeSupabaseClient(
      'https://abcdefghijkl.supabase.co/rest/v1',
      'sb_publishable_example'
    );
    expect(result.client).toBeNull();
    expect(result.error).toContain('https://abcdefghijkl.supabase.co');
  });

  it('creates client cleanly when valid https URL and key are provided', () => {
    const result = createSafeSupabaseClient(
      'https://exampleproject.supabase.co/',
      'sb_publishable_example_key'
    );
    expect(result.error).toBeNull();
    expect(result.client).not.toBeNull();
  });
});
