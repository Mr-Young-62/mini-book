import React, { useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, LoaderCircle, LogOut, ShieldAlert } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import brandLogo from '../assets/meeliefont-logo.png';
import { BrandSymbol } from '../components/BrandMark';
import {
  AuthErrorFeedback,
  AuthErrorField,
  buildCredentialFeedback,
  isInvalidCredentialsError,
  resolveAuthError,
} from '../lib/authErrors';
import { resolveAuthRedirectUrl } from '../lib/authRedirect';

interface AuthPageProps {
  supabase: SupabaseClient | null;
  message?: string | null;
  onSignOut?: () => void;
  canRequestAccess?: boolean;
  onRequestAccess?: () => void;
  requestAccessBusy?: boolean;
  requestAccessNotice?: string | null;
  requestAccessError?: string | null;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  supabase,
  message,
  onSignOut,
  canRequestAccess = false,
  onRequestAccess,
  requestAccessBusy = false,
  requestAccessNotice,
  requestAccessError,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldError, setFieldError] = useState<AuthErrorFeedback | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const clearFieldErrorFor = (field: AuthErrorField) => {
    setFieldError((current) => {
      if (!current) return null;
      if (current.field === field || current.field === 'form') return null;
      if (current.field === 'credentials' && (field === 'email' || field === 'password')) {
        return null;
      }
      return current;
    });
  };

  const hasFieldError = (field: AuthErrorField) =>
    fieldError?.field === field ||
    (fieldError?.field === 'credentials' && (field === 'email' || field === 'password'));

  const inputClassFor = (field: AuthErrorField, extra = 'px-4') =>
    `w-full min-h-[48px] rounded-[14px] border ${extra} py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 transition-colors ${
      hasFieldError(field)
        ? 'bg-error-container/25 border-error/75 focus:bg-surface-container-high focus:border-error focus:ring-error/20'
        : 'bg-surface-container border-transparent focus:bg-surface-container-high focus:border-secondary/60 focus:ring-secondary/25'
    }`;

  const switchToMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setFieldError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setFieldError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setFieldError({ field: 'fullName', message: 'Nama lengkap minimal 2 karakter.' });
        return;
      }
      if (password.length < 8) {
        setFieldError({ field: 'password', message: 'Password minimal 8 karakter.' });
        return;
      }
      if (password !== confirmPassword) {
        setFieldError({ field: 'confirmPassword', message: 'Konfirmasi password tidak sama.' });
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          setNotice('Registrasi berhasil. Anda telah masuk secara otomatis.');
        } else {
          const recipient = data.user?.email || normalizedEmail;
          setNotice(`Registrasi berhasil untuk ${recipient}. Periksa kotak masuk atau folder spam email Anda untuk tautan konfirmasi sebelum masuk.`);
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (authError) {
      if (
        mode === 'login' &&
        import.meta.env.VITE_ENABLE_LOGIN_EMAIL_CHECK === 'true' &&
        isInvalidCredentialsError(authError)
      ) {
        let emailExists: boolean | null = null;
        let timeoutId: number | undefined;
        try {
          const checkPromise = supabase.functions.invoke<{ exists?: unknown }>(
            'check-login-email',
            { body: { email: normalizedEmail } },
          );
          const timeoutPromise = new Promise<null>((resolve) => {
            timeoutId = window.setTimeout(() => resolve(null), 2500);
          });
          const outcome = await Promise.race([checkPromise, timeoutPromise]);
          if (outcome && !outcome.error && typeof outcome.data?.exists === 'boolean') {
            emailExists = outcome.data.exists;
          }
        } catch {
          emailExists = null;
        } finally {
          if (timeoutId !== undefined) {
            window.clearTimeout(timeoutId);
          }
        }
        setFieldError(buildCredentialFeedback(emailExists));
      } else {
        setFieldError(resolveAuthError(authError, mode));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) return;
    setFieldError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const redirectTo = resolveAuthRedirectUrl(
        import.meta.env.VITE_AUTH_REDIRECT_URL,
        window.location.origin,
      );
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (oauthError) throw oauthError;
    } catch (oauthError) {
      setFieldError(resolveAuthError(oauthError, 'google'));
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase || resetBusy) return;
    if (!email.trim()) {
      setNotice(null);
      setFieldError({
        field: 'email',
        message: 'Masukkan alamat email Anda terlebih dahulu untuk reset password.',
      });
      emailInputRef.current?.focus();
      return;
    }
    setFieldError(null);
    setNotice(null);
    setResetBusy(true);
    try {
      const redirectTo = resolveAuthRedirectUrl(
        import.meta.env.VITE_AUTH_REDIRECT_URL,
        window.location.origin,
      );
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo },
      );
      if (resetError) throw resetError;
      setNotice(`Email reset password dikirim ke ${email.trim().toLowerCase()}. Periksa inbox dan folder spam.`);
    } catch (resetError) {
      setFieldError(resolveAuthError(resetError, 'reset'));
    } finally {
      setResetBusy(false);
    }
  };

  const formBannerError = fieldError?.field === 'form' ? fieldError.message : null;

  return (
    <main className="min-h-dvh bg-surface flex items-center justify-center p-4">
      <section className="w-full max-w-sm rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-5 sm:p-8 modal-dialog-enter">
        <div className="mb-6 flex flex-col items-center gap-2.5">
          <div className="inline-flex items-center gap-2.5">
            <span className="brand-mark" aria-hidden="true">
              <BrandSymbol className="w-[18px] h-[18px]" />
            </span>
            <img
              src={brandLogo}
              alt="MeelieFont"
              className="h-12 sm:h-14 w-auto max-w-[196px] object-contain drop-shadow-[0_1px_2px_rgba(74,56,38,0.14)]"
            />
          </div>
          <div className="text-center">
            <p className="text-xs font-medium text-on-surface-subtle">
              {mode === 'login' ? 'Masuk ke akun perpustakaan' : 'Buat akun perpustakaan'}
            </p>
          </div>
        </div>

        {(message || formBannerError || notice || requestAccessNotice || requestAccessError) && (
          <div
            role={notice || requestAccessNotice ? 'status' : 'alert'}
            className={`mb-4 flex gap-2 rounded-[12px] p-3 text-xs ${
              notice || requestAccessNotice
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-error-container text-on-surface'
            }`}
          >
            {notice || requestAccessNotice
              ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
              : <ShieldAlert className="h-4 w-4 shrink-0 text-error" strokeWidth={1.5} aria-hidden="true" />}
            <span>{formBannerError || requestAccessError || requestAccessNotice || notice || message}</span>
          </div>
        )}

        {!supabase ? (
          <p className="text-sm text-on-surface-subtle">
            Koneksi Supabase belum siap. Periksa URL dan kunci publik di menu Pengaturan.
          </p>
        ) : onSignOut ? (
          <div className="space-y-4">
            <p className="text-sm text-on-surface-subtle">
              {canRequestAccess
                ? 'Akun terautentikasi, tetapi belum memiliki role perpustakaan. Ajukan akses kepada administrator.'
                : 'Role akun gagal dimuat. Periksa pesan di atas, lalu hubungi administrator.'}
            </p>
            {canRequestAccess && onRequestAccess && (
              <button
                type="button"
                onClick={onRequestAccess}
                disabled={requestAccessBusy}
                className="btn-primary-tactile inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                {requestAccessBusy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Minta akses perpustakaan
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-full bg-surface-container px-5 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Keluar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-fullname" className="block text-xs font-medium text-on-surface-variant">
                  Nama lengkap
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                  value={fullName}
                  aria-invalid={fieldError?.field === 'fullName' || undefined}
                  aria-describedby={fieldError?.field === 'fullName' ? 'auth-fullname-error' : undefined}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    clearFieldErrorFor('fullName');
                  }}
                  className={`mt-1 ${inputClassFor('fullName')}`}
                />
                {fieldError?.field === 'fullName' && (
                  <p id="auth-fullname-error" role="alert" className="mt-1.5 text-xs font-medium text-error leading-relaxed">
                    {fieldError.message}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-on-surface-variant">
                Email
              </label>
              <input
                ref={emailInputRef}
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                aria-invalid={hasFieldError('email') || undefined}
                aria-describedby={
                  fieldError?.field === 'email'
                    ? 'auth-email-error'
                    : fieldError?.field === 'credentials'
                    ? 'auth-password-error'
                    : undefined
                }
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearFieldErrorFor('email');
                }}
                className={`mt-1 ${inputClassFor('email')}`}
              />
              {fieldError?.field === 'email' && (
                <p id="auth-email-error" role="alert" className="mt-1.5 text-xs font-medium text-error leading-relaxed">
                  <span>{fieldError.message}</span>
                  {(fieldError.showRegisterLink || fieldError.showLoginLink || fieldError.showForgotLink) && (
                    <>
                      {' '}
                      {fieldError.showRegisterLink && (
                        <button
                          type="button"
                          onClick={() => switchToMode('register')}
                          className="underline underline-offset-2 font-semibold text-error hover:text-error-hover"
                        >
                          Daftar akun
                        </button>
                      )}
                      {fieldError.showLoginLink && (
                        <button
                          type="button"
                          onClick={() => switchToMode('login')}
                          className="underline underline-offset-2 font-semibold text-error hover:text-error-hover"
                        >
                          Masuk
                        </button>
                      )}
                      {fieldError.showLoginLink && fieldError.showForgotLink && ' atau '}
                      {fieldError.showForgotLink && (
                        <button
                          type="button"
                          disabled={submitting || resetBusy}
                          onClick={() => void handleForgotPassword()}
                          className="underline underline-offset-2 font-semibold text-error hover:text-error-hover disabled:opacity-50"
                        >
                          {resetBusy ? 'Mengirim tautan...' : 'Lupa password?'}
                        </button>
                      )}
                    </>
                  )}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-on-surface-variant">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 8 : undefined}
                  maxLength={72}
                  value={password}
                  aria-invalid={hasFieldError('password') || undefined}
                  aria-describedby={
                    fieldError?.field === 'password' || fieldError?.field === 'credentials'
                      ? 'auth-password-error'
                      : undefined
                  }
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearFieldErrorFor('password');
                  }}
                  className={inputClassFor('password', 'pl-4 pr-11')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  )}
                </button>
              </div>
              {(fieldError?.field === 'password' || fieldError?.field === 'credentials') && (
                <p id="auth-password-error" role="alert" className="mt-1.5 text-xs font-medium text-error leading-relaxed">
                  <span>{fieldError.message}</span>
                  {fieldError.showForgotLink && (
                    <>
                      {' '}
                      <button
                        type="button"
                        disabled={submitting || resetBusy}
                        onClick={() => void handleForgotPassword()}
                        className="underline underline-offset-2 font-semibold text-error hover:text-error-hover disabled:opacity-50"
                      >
                        {resetBusy ? 'Mengirim tautan...' : 'Lupa password?'}
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-on-surface-variant">
                  Konfirmasi password
                </label>
                <div className="relative mt-1">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    value={confirmPassword}
                    aria-invalid={fieldError?.field === 'confirmPassword' || undefined}
                    aria-describedby={fieldError?.field === 'confirmPassword' ? 'auth-confirm-error' : undefined}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      clearFieldErrorFor('confirmPassword');
                    }}
                    className={inputClassFor('confirmPassword', 'pl-4 pr-11')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi password'
                        : 'Tampilkan konfirmasi password'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldError?.field === 'confirmPassword' && (
                  <p id="auth-confirm-error" role="alert" className="mt-1.5 text-xs font-medium text-error leading-relaxed">
                    {fieldError.message}
                  </p>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary-tactile inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
            >
              {submitting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {mode === 'login' ? 'Masuk' : 'Daftar'}
            </button>
            <div className="py-1 text-center text-[12px] font-medium text-on-surface-subtle">atau</div>
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={submitting}
              className="inline-flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-surface-container px-5 text-sm font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-[0.38]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              Lanjutkan dengan Google
            </button>
            <p className="text-center text-[11px] text-on-surface-subtle">
              Akun Google langsung masuk tanpa verifikasi email tambahan.
            </p>
            <p className="text-center text-[11px] leading-relaxed text-on-surface-subtle">
              {mode === 'register'
                ? 'Akun baru mendapat role Member; admin perpustakaan dapat menaikkan peran.'
                : 'Jika belum memiliki akun, Anda dapat mendaftar.'}
            </p>
            {mode === 'login' && (
              <button
                type="button"
                disabled={submitting || resetBusy}
                onClick={() => void handleForgotPassword()}
                className="w-full min-h-[44px] touch-target-y inline-flex items-center justify-center gap-1.5 rounded-full text-center text-xs font-semibold text-on-primary-container hover:bg-surface-container hover:underline disabled:opacity-[0.38]"
              >
                {resetBusy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{resetBusy ? 'Mengirim tautan reset...' : 'Lupa password?'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => switchToMode(mode === 'login' ? 'register' : 'login')}
              className="w-full min-h-[44px] touch-target-y inline-flex items-center justify-center rounded-full text-center text-xs font-semibold text-on-primary-container hover:bg-surface-container hover:underline"
            >
              {mode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
};
