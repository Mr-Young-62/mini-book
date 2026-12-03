import { describe, expect, it } from 'vitest';
import {
  buildCredentialFeedback,
  formatAuthErrorMessage,
  isInvalidCredentialsError,
  resolveAuthError,
} from './authErrors';

describe('formatAuthErrorMessage', () => {
  it('translates invalid login credentials cleanly without email enumeration', () => {
    const msg = formatAuthErrorMessage(new Error('Invalid login credentials'), 'login');
    expect(msg).toContain('Email atau password tidak sesuai');
    expect(msg).toContain('Lupa password');
    expect(msg).not.toContain('Invalid login credentials');
  });

  it('translates common Supabase auth errors and codes into Bahasa Indonesia', () => {
    expect(formatAuthErrorMessage({ message: 'Email not confirmed' }, 'login')).toContain(
      'Email belum dikonfirmasi',
    );
    expect(
      formatAuthErrorMessage({ message: 'User already registered' }, 'register'),
    ).toContain('Email ini sudah terdaftar');
    expect(
      formatAuthErrorMessage({ code: 'weak_password', message: 'Password too short' }, 'register'),
    ).toContain('minimal 8 karakter');
    expect(
      formatAuthErrorMessage(new Error('Unable to validate email address: invalid format'), 'register'),
    ).toContain('Format alamat email tidak valid');
    expect(
      formatAuthErrorMessage(
        new Error('For security purposes, you can only request this after 42 seconds.'),
        'reset',
      ),
    ).toContain('Terlalu banyak percobaan');
    expect(
      formatAuthErrorMessage(new Error('Signups not allowed for this instance'), 'register'),
    ).toContain('dinonaktifkan oleh administrator');
    expect(
      formatAuthErrorMessage(new Error('Unsupported provider: provider is not enabled'), 'google'),
    ).toContain('Masuk dengan Google belum diaktifkan');
    expect(formatAuthErrorMessage(new TypeError('Failed to fetch'), 'login')).toContain(
      'Tidak dapat terhubung ke server',
    );
  });

  it('formats unknown errors with an action-specific Indonesian prefix', () => {
    expect(formatAuthErrorMessage(new Error('Unexpected gateway issue'), 'login')).toBe(
      'Masuk gagal: Unexpected gateway issue',
    );
    expect(formatAuthErrorMessage(new Error('OAuth timeout'), 'google')).toBe(
      'Masuk dengan Google gagal: OAuth timeout',
    );
    expect(formatAuthErrorMessage(new Error('Token expired'), 'register')).toBe(
      'Pendaftaran gagal: Token expired',
    );
    expect(formatAuthErrorMessage(new Error('SMTP error'), 'reset')).toBe(
      'Gagal mengirim tautan reset password: SMTP error',
    );
  });
});

describe('resolveAuthError and buildCredentialFeedback', () => {
  it('identifies invalid credential errors reliably', () => {
    expect(isInvalidCredentialsError(new Error('Invalid login credentials'))).toBe(true);
    expect(isInvalidCredentialsError({ code: 'invalid_credentials', message: 'bad' })).toBe(true);
    expect(isInvalidCredentialsError(new Error('Email not confirmed'))).toBe(false);
  });

  it('distinguishes unregistered email, wrong password, and unknown fallback cleanly', () => {
    const missingEmail = buildCredentialFeedback(false);
    expect(missingEmail.field).toBe('email');
    expect(missingEmail.message).toBe('Email ini belum terdaftar.');
    expect(missingEmail.showRegisterLink).toBe(true);
    expect(missingEmail.showForgotLink).toBeUndefined();

    const wrongPassword = buildCredentialFeedback(true);
    expect(wrongPassword.field).toBe('password');
    expect(wrongPassword.message).toBe('Password tidak sesuai.');
    expect(wrongPassword.showForgotLink).toBe(true);
    expect(wrongPassword.showRegisterLink).toBeUndefined();

    const fallback = buildCredentialFeedback(null);
    expect(fallback.field).toBe('credentials');
    expect(fallback.message).toBe('Email atau password tidak sesuai.');
    expect(fallback.showForgotLink).toBe(true);
    expect(fallback.showRegisterLink).toBeUndefined();
  });

  it('maps credential fallback to credentials (both fields) in resolveAuthError', () => {
    const resolved = resolveAuthError(new Error('Invalid login credentials'), 'login');
    expect(resolved.field).toBe('credentials');
    expect(resolved.showForgotLink).toBe(true);
  });

  it('maps email validation, confirmation, and duplicate email errors to email field', () => {
    const invalidEmail = resolveAuthError(
      new Error('Unable to validate email address: invalid format'),
      'register',
    );
    expect(invalidEmail.field).toBe('email');

    const unconfirmed = resolveAuthError({ message: 'Email not confirmed' }, 'login');
    expect(unconfirmed.field).toBe('email');

    const exists = resolveAuthError({ message: 'User already registered' }, 'register');
    expect(exists.field).toBe('email');
    expect(exists.showLoginLink).toBe(true);
    expect(exists.showForgotLink).toBe(true);
  });

  it('maps network and rate-limit errors to form banner', () => {
    expect(resolveAuthError(new TypeError('Failed to fetch'), 'login').field).toBe('form');
    expect(resolveAuthError(new Error('Too many requests (429)'), 'login').field).toBe('form');
  });
});
