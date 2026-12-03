import { getErrorMessage } from './errorMessage';

export type AuthAction = 'login' | 'register' | 'google' | 'reset';
export type AuthErrorField =
  | 'form'
  | 'fullName'
  | 'email'
  | 'password'
  | 'confirmPassword'
  | 'credentials';

export interface AuthErrorFeedback {
  field: AuthErrorField;
  message: string;
  showForgotLink?: boolean;
  showRegisterLink?: boolean;
  showLoginLink?: boolean;
}

function extractAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') return code.trim().toLowerCase();
  }
  return '';
}

export function isInvalidCredentialsError(error: unknown): boolean {
  const raw = getErrorMessage(error).toLowerCase();
  const code = extractAuthErrorCode(error);
  return (
    code === 'invalid_credentials' ||
    raw.includes('invalid login credentials') ||
    raw.includes('invalid_credentials')
  );
}

/**
 * Builds targeted field-level feedback after a failed credential sign-in.
 * When email existence is unknown (`null`), falls back to highlighting both fields
 * (`credentials`) with a concise anti-enumeration message.
 */
export function buildCredentialFeedback(emailExists: boolean | null): AuthErrorFeedback {
  if (emailExists === false) {
    return {
      field: 'email',
      message: 'Email ini belum terdaftar.',
      showRegisterLink: true,
    };
  }
  if (emailExists === true) {
    return {
      field: 'password',
      message: 'Password tidak sesuai.',
      showForgotLink: true,
    };
  }
  return {
    field: 'credentials',
    message: 'Email atau password tidak sesuai.',
    showForgotLink: true,
  };
}

/**
 * Resolves Supabase Auth errors to a target form field and clear Bahasa Indonesia
 * guidance while keeping anti-enumeration behavior on fallback.
 */
export function resolveAuthError(error: unknown, action: AuthAction): AuthErrorFeedback {
  const raw = getErrorMessage(error);
  const lower = raw.toLowerCase();
  const code = extractAuthErrorCode(error);

  if (isInvalidCredentialsError(error)) {
    return buildCredentialFeedback(null);
  }

  if (
    code === 'email_not_confirmed' ||
    lower.includes('email not confirmed') ||
    lower.includes('email_not_confirmed')
  ) {
    return {
      field: 'email',
      message:
        'Email belum dikonfirmasi. Periksa kotak masuk atau folder spam Anda lalu klik tautan verifikasi.',
    };
  }

  if (
    code === 'user_already_exists' ||
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return {
      field: 'email',
      message: 'Email ini sudah terdaftar.',
      showLoginLink: true,
      showForgotLink: true,
    };
  }

  if (
    code === 'weak_password' ||
    lower.includes('password should be at least') ||
    lower.includes('weak_password')
  ) {
    return {
      field: 'password',
      message: 'Password minimal 8 karakter dan tidak boleh terlalu mudah ditebak.',
    };
  }

  if (
    code === 'email_address_invalid' ||
    lower.includes('unable to validate email') ||
    lower.includes('invalid email')
  ) {
    return {
      field: 'email',
      message: 'Format alamat email tidak valid. Pastikan penulisan email sudah benar.',
    };
  }

  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    lower.includes('for security purposes') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    /\b429\b/.test(lower)
  ) {
    return {
      field: 'form',
      message: 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa saat lalu coba lagi.',
    };
  }

  if (
    code === 'signup_disabled' ||
    lower.includes('signups not allowed') ||
    lower.includes('signup_disabled')
  ) {
    return {
      field: 'form',
      message: 'Pendaftaran akun baru saat ini dinonaktifkan oleh administrator.',
    };
  }

  if (
    code === 'provider_disabled' ||
    lower.includes('provider is not enabled') ||
    lower.includes('unsupported provider')
  ) {
    return {
      field: 'form',
      message: 'Masuk dengan Google belum diaktifkan pada server perpustakaan ini.',
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('network request failed')
  ) {
    return {
      field: 'form',
      message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.',
    };
  }

  if (action === 'google') return { field: 'form', message: `Masuk dengan Google gagal: ${raw}` };
  if (action === 'register') return { field: 'form', message: `Pendaftaran gagal: ${raw}` };
  if (action === 'reset') {
    return { field: 'form', message: `Gagal mengirim tautan reset password: ${raw}` };
  }
  return { field: 'form', message: `Masuk gagal: ${raw}` };
}

/**
 * Formats an auth error into a single summary string (used by callers without field UI).
 */
export function formatAuthErrorMessage(error: unknown, action: AuthAction): string {
  const resolved = resolveAuthError(error, action);
  if (resolved.field === 'credentials' && resolved.showForgotLink) {
    return `${resolved.message} Periksa kembali penulisan email dan password Anda, atau pilih Lupa password.`;
  }
  return resolved.message;
}
