import { createClient, SupabaseClient } from '@supabase/supabase-js';

const LOCK_SUPABASE_CONFIG = true;

export function normalizeSupabaseProjectUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

const envUrl = normalizeSupabaseProjectUrl(import.meta.env.VITE_SUPABASE_URL || '');
const envKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const buildTimeSupabaseUrl = envUrl;

function getStoredConfig(): { url: string; key: string } {
  try {
    return {
      url: typeof window !== 'undefined' ? localStorage.getItem('readowl_supabase_url') || '' : '',
      key: typeof window !== 'undefined' ? localStorage.getItem('readowl_supabase_key') || '' : '',
    };
  } catch {
    return { url: '', key: '' };
  }
}

function isValidConfig(url: string, key: string): boolean {
  return Boolean(
    url &&
    key &&
    !url.includes('your-project-id') &&
    !key.includes('your_publishable_key')
  );
}

function isServiceRoleKey(key: string): boolean {
  if (/^sb_secret_/i.test(key)) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded));
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

function createSupabaseClient(url: string, key: string): SupabaseClient | null {
  const normalizedUrl = normalizeSupabaseProjectUrl(url);
  if (!isValidConfig(normalizedUrl, key)) return null;
  if (isServiceRoleKey(key)) {
    console.error('Refusing to initialize Supabase with a service role key in the browser.');
    return null;
  }
  try {
    return createClient(normalizedUrl, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  } catch (err) {
    console.warn('Could not initialize Supabase client:', err);
    return null;
  }
}

export let effectiveSupabaseUrl = '';
export let effectiveSupabaseKey = '';
export let isSupabaseConfigured = false;
export let supabase: SupabaseClient | null = null;
export let metadataSupabase: SupabaseClient | null = createSupabaseClient(envUrl, envKey);

if (LOCK_SUPABASE_CONFIG && typeof window !== 'undefined') {
  try {
    localStorage.removeItem('readowl_supabase_url');
    localStorage.removeItem('readowl_supabase_key');
  } catch {
    // ignore storage failures
  }
}

const storedConfig = LOCK_SUPABASE_CONFIG ? { url: '', key: '' } : getStoredConfig();
effectiveSupabaseUrl = storedConfig.url || envUrl;
effectiveSupabaseKey = storedConfig.key || envKey;
supabase = createSupabaseClient(effectiveSupabaseUrl, effectiveSupabaseKey);
isSupabaseConfigured = supabase !== null;

function refreshSupabaseClient(url: string, key: string): void {
  effectiveSupabaseUrl = url;
  effectiveSupabaseKey = key;
  supabase = createSupabaseClient(url, key);
  isSupabaseConfigured = supabase !== null;
  metadataSupabase = createSupabaseClient(url, key);
}

export function resetSupabaseConfig(): void {
  if (LOCK_SUPABASE_CONFIG) {
    refreshSupabaseClient(envUrl, envKey);
    return;
  }

  try {
    localStorage.removeItem('readowl_supabase_url');
    localStorage.removeItem('readowl_supabase_key');
  } catch {
    // ignore storage failures
  }
  refreshSupabaseClient(envUrl, envKey);
}

export function validateSupabaseConfigInput(
  url: string,
  key: string,
  buildUrl: string = envUrl,
): { ok: true; normalizedUrl: string } | { ok: false; error: string } {
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();
  if (!trimmedUrl) {
    return { ok: false, error: 'Supabase URL harus diisi.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  if (parsedUrl.username || parsedUrl.password) {
    return { ok: false, error: 'Supabase URL tidak boleh berisi username atau password.' };
  }

  const host = parsedUrl.hostname.toLowerCase();
  const isLocalDevelopment = parsedUrl.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(host);
  if (parsedUrl.protocol !== 'https:' && !isLocalDevelopment) {
    return { ok: false, error: 'Supabase URL must use HTTPS (HTTP is allowed only for localhost).' };
  }

  // Never send sign-in credentials to an arbitrary host. Always require the
  // build-configured project host, a *.supabase.co domain, or localhost.
  let buildHost = '';
  try {
    buildHost = new URL(buildUrl).hostname.toLowerCase();
  } catch {
    // No build-time URL configured; fall back to *.supabase.co or localhost check.
  }
  const isSupabaseHost = host.endsWith('.supabase.co') && host.length > '.supabase.co'.length;
  const isAllowedHost = (Boolean(buildHost) && host === buildHost) || isSupabaseHost || isLocalDevelopment;
  if (!isAllowedHost) {
    return {
      ok: false,
      error: `Supabase URL host "${parsedUrl.hostname}" is not allowed. Use the configured project or a *.supabase.co domain.`,
    };
  }

  if (!trimmedKey || trimmedKey.length < 20) {
    return { ok: false, error: 'Invalid Supabase Publishable / Anon key format' };
  }

  if (isServiceRoleKey(trimmedKey)) {
    return { ok: false, error: 'Service role / secret key tidak boleh digunakan di aplikasi klien.' };
  }

  return { ok: true, normalizedUrl: parsedUrl.toString().replace(/\/+$/, '') };
}

/**
 * Configure or update Supabase credentials dynamically
 */
export function configureSupabase(url: string, key: string): { success: boolean; error?: string } {
  if (LOCK_SUPABASE_CONFIG) {
    return { success: false, error: 'Koneksi Supabase dikunci pada build ini; ubah VITE_* saat build, bukan runtime.' };
  }

  const validation = validateSupabaseConfigInput(url, key, envUrl);
  if (!validation.ok) {
    return { success: false, error: validation.error };
  }

  const trimmedKey = key.trim();
  try {
    localStorage.setItem('readowl_supabase_url', validation.normalizedUrl);
    localStorage.setItem('readowl_supabase_key', trimmedKey);
    refreshSupabaseClient(validation.normalizedUrl, trimmedKey);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}
