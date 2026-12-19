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

import { LibraryService } from '../services/libraryService';
import { ToastProvider } from '../components/ToastProvider';
import { BookshelfPage } from './BookshelfPage';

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

async function seedLocalBook(title: string, isbn13: string) {
  return LibraryService.addBook({
    title,
    authors: ['Pramoedya Ananta Toer'],
    publisher: 'Lentera Dipantara',
    publicationYear: 2005,
    language: 'id',
    pageCount: 535,
    stockCount: 2,
    isbn13,
    categories: ['Fiksi'],
    source: 'manual',
  });
}

describe('BookshelfPage workflow', () => {
  it('switches view modes, opens book detail, updates metadata, and archives/restores a book', async () => {
    await seedLocalBook('Bumi Manusia', '9789799731234');
    await seedLocalBook('Anak Semua Bangsa', '9789799731241');

    render(
      <ToastProvider>
        <BookshelfPage onNavigateToScanner={vi.fn()} />
      </ToastProvider>,
    );

    await screen.findByText(/2 judul/i);

    const gridBtn = screen.getByTitle('Tampilan Kotak');
    fireEvent.click(gridBtn);
    expect(gridBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(screen.getByPlaceholderText(/Cari judul, penulis, atau ISBN/i), {
      target: { value: 'Bumi Manusia' },
    });
    expect(screen.queryByText('Anak Semua Bangsa')).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Bumi Manusia/i })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Bumi Manusia' });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ubah data' }));
    const titleInput = screen.getByLabelText(/Judul/i);
    fireEvent.change(titleInput, { target: { value: 'Bumi Manusia (Edisi Baru)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await screen.findByRole('heading', { level: 2, name: 'Bumi Manusia (Edisi Baru)' });

    fireEvent.click(screen.getByRole('button', { name: 'Arsipkan' }));
    fireEvent.click(screen.getByRole('button', { name: /Ya, arsipkan/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Arsip' }));
    await screen.findByText('Bumi Manusia (Edisi Baru)');
    fireEvent.click(screen.getByRole('button', { name: 'Pulihkan' }));

    await waitFor(() => {
      expect(screen.getByText('Belum ada buku yang diarsipkan.')).toBeInTheDocument();
    });
  });
});
