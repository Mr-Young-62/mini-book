// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({
  supabase: null,
  metadataSupabase: null,
  isSupabaseConfigured: false,
  effectiveSupabaseUrl: '',
  effectiveSupabaseKey: '',
  buildTimeSupabaseUrl: '',
  normalizeSupabaseProjectUrl: (url: string) => url,
  configureSupabase: vi.fn(),
  resetSupabaseConfig: vi.fn(),
}));

import { ToastProvider } from '../components/ToastProvider';
import { LoansPage } from './LoansPage';

beforeEach(() => {
  localStorage.clear();
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  }
});

afterEach(() => {
  cleanup();
});

describe('LoansPage loan and return workflows', () => {
  it('creates a manual loan, marks it returned, reopens it, and deletes with confirmation', async () => {
    render(
      <ToastProvider>
        <LoansPage />
      </ToastProvider>,
    );

    await screen.findByText('Belum ada catatan pinjaman');

    fireEvent.click(screen.getByRole('button', { name: /Catat pinjaman pertama/i }));
    await screen.findByRole('dialog');

    fireEvent.change(screen.getByLabelText(/Nama barang \/ judul buku/i), {
      target: { value: 'Kamus Besar Bahasa Indonesia' },
    });
    fireEvent.change(screen.getByLabelText(/Nama peminjam/i), {
      target: { value: 'Dewi Sartika' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simpan pinjaman' }));

    await screen.findByText('Kamus Besar Bahasa Indonesia');
    expect(screen.getByText(/Peminjam: Dewi Sartika/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tandai dikembalikan' }));
    await screen.findByText('Tandai dipinjam lagi');

    fireEvent.click(screen.getByRole('button', { name: 'Tandai dipinjam lagi' }));
    await screen.findByText('Tandai dikembalikan');

    fireEvent.click(
      screen.getByRole('button', { name: /Hapus catatan pinjaman Kamus Besar Bahasa Indonesia/i }),
    );
    expect(screen.getByText('Hapus catatan pinjaman ini?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ya, hapus/i }));

    await waitFor(() => {
      expect(screen.getByText('Belum ada catatan pinjaman')).toBeInTheDocument();
    });
  });
});
