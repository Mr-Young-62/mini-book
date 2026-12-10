import { describe, expect, it } from 'vitest';
import { normalizeSupabaseProjectUrl, validateSupabaseConfigInput } from './supabase';

const VALID_PUBLISHABLE_KEY = 'sb_publishable_demo_1234567890abcdef';

function encodeJwtPayload(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

describe('validateSupabaseConfigInput', () => {
  it('enforces allowed hosts even when buildUrl is empty', () => {
    expect(
      validateSupabaseConfigInput('https://evil.example.com', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(false);
    expect(
      validateSupabaseConfigInput('https://not-supabase.co', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(false);
    expect(
      validateSupabaseConfigInput('https://demo.supabase.co', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(true);
    expect(
      validateSupabaseConfigInput('http://localhost:54321', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(true);
    expect(
      validateSupabaseConfigInput('http://127.0.0.1:54321', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(true);
  });

  it('matches custom buildUrl host and rejects non-matching third-party hosts', () => {
    const customBuildUrl = 'https://db.library.org';
    expect(
      validateSupabaseConfigInput('https://db.library.org', VALID_PUBLISHABLE_KEY, customBuildUrl).ok,
    ).toBe(true);
    expect(
      validateSupabaseConfigInput('https://evil.example.com', VALID_PUBLISHABLE_KEY, customBuildUrl).ok,
    ).toBe(false);
  });

  it('rejects insecure protocols, embedded credentials, short keys, and service_role keys', () => {
    expect(
      validateSupabaseConfigInput('http://demo.supabase.co', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(false);
    expect(
      validateSupabaseConfigInput('https://user:pass@demo.supabase.co', VALID_PUBLISHABLE_KEY, '').ok,
    ).toBe(false);
    expect(
      validateSupabaseConfigInput('https://demo.supabase.co', 'short-key', '').ok,
    ).toBe(false);
    expect(
      validateSupabaseConfigInput('https://demo.supabase.co', 'sb_secret_abcdef123456789012345', '').ok,
    ).toBe(false);

    const serviceJwt = encodeJwtPayload({ role: 'service_role', iss: 'supabase' });
    expect(
      validateSupabaseConfigInput('https://demo.supabase.co', serviceJwt, '').ok,
    ).toBe(false);
  });

  it('normalizes trailing slashes from validated Supabase URLs', () => {
    expect(
      validateSupabaseConfigInput('https://demo.supabase.co/', VALID_PUBLISHABLE_KEY, ''),
    ).toEqual({
      ok: true,
      normalizedUrl: 'https://demo.supabase.co',
    });
  });

  it('strips accidental subpaths like /functions/v1 from project URLs', () => {
    expect(
      normalizeSupabaseProjectUrl('https://demo.supabase.co/functions/v1'),
    ).toBe('https://demo.supabase.co');
    expect(
      normalizeSupabaseProjectUrl('http://localhost:54321/rest/v1'),
    ).toBe('http://localhost:54321');
  });
});
