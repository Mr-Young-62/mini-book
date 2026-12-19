// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthPage } from './AuthPage';

afterEach(() => {
  cleanup();
});

const mockSupabase = {
  auth: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signInWithOAuth: vi.fn(),
    resetPasswordForEmail: vi.fn(),
  },
  functions: {
    invoke: vi.fn(),
  },
} as any;

describe('AuthPage', () => {
  it('switches cleanly between login and registration modes', () => {
    render(<AuthPage supabase={mockSupabase} />);

    expect(screen.getByText('Masuk ke akun perpustakaan')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nama lengkap')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Belum punya akun\? Daftar/i }));

    expect(screen.getByText('Buat akun perpustakaan')).toBeInTheDocument();
    expect(screen.getByLabelText('Nama lengkap')).toBeInTheDocument();
    expect(screen.getByLabelText('Konfirmasi password')).toBeInTheDocument();
  });

  it('shows inline validation when registration passwords do not match', () => {
    render(<AuthPage supabase={mockSupabase} />);

    fireEvent.click(screen.getByRole('button', { name: /Belum punya akun\? Daftar/i }));
    fireEvent.change(screen.getByLabelText('Nama lengkap'), { target: { value: 'Rina Pustakawan' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'rina@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Rahasia123!' } });
    fireEvent.change(screen.getByLabelText('Konfirmasi password'), { target: { value: 'Berbeda123!' } });

    fireEvent.submit(screen.getByRole('button', { name: 'Daftar' }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent('Konfirmasi password tidak sama.');
    expect(mockSupabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('renders access request CTA when signed in without library role', () => {
    const onSignOut = vi.fn();
    const onRequestAccess = vi.fn();
    render(
      <AuthPage
        supabase={mockSupabase}
        message="Akun berhasil masuk, tetapi belum memiliki role perpustakaan."
        onSignOut={onSignOut}
        canRequestAccess
        onRequestAccess={onRequestAccess}
      />,
    );

    const requestBtn = screen.getByRole('button', { name: /Minta akses perpustakaan/i });
    fireEvent.click(requestBtn);
    expect(onRequestAccess).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Keluar/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('uses anti-enumeration feedback on failed login without invoking check-login-email by default', async () => {
    mockSupabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials', code: 'invalid_credentials' },
    });
    mockSupabase.functions.invoke.mockClear();

    render(<AuthPage supabase={mockSupabase} />);

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'WrongPass123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Masuk' }).closest('form')!);

    await waitFor(() => {
      expect(screen.getByText(/Email atau password tidak sesuai/i)).toBeInTheDocument();
    });
    expect(mockSupabase.functions.invoke).not.toHaveBeenCalled();
  });
});
