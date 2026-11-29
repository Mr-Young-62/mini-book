import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarClock,
  Search,
  Grid,
  List,
  Library,
  Plus,
  Trash2,
  RotateCcw,
  Archive,
  Pencil,
  X,
} from 'lucide-react';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { Book, LoanRecord, ScannedBookMetadata } from '../types/library';
import { formatIsbn, isValidIsbn, normalizeToIsbn13 } from '../services/isbnValidator';
import { formatAddedAt } from '../lib/datetime';
import { BookStockInfo, getActiveLoanCountByBook, getBookStockInfo, normalizeStockCount } from '../lib/stock';
import { BookCard } from '../components/BookCard';
import { WoodenBookshelf } from '../components/WoodenBookshelf';
import { CategorySelect } from '../components/CategorySelect';
import { getCategorySwatch } from '../lib/categoryColor';
import { buildCategoryOptions } from '../lib/categoryOptions';
import { useToast } from '../components/ToastProvider';
import {
  EmptySearchIllustration,
  ReadingCornerEmptyIllustration,
} from '../components/LibraryIllustrations';

const formatAuthorList = (authors?: { name: string }[]): string => {
  const clean = (authors ?? [])
    .map((a) => a.name.trim())
    .filter((name) => {
      const lower = name.toLowerCase();
      return Boolean(name) && lower !== 'unknown author' && lower !== 'unknown';
    });
  return clean.length > 0 ? clean.join(', ') : 'Penulis belum dicatat';
};

const renderStockBadge = (stock: BookStockInfo) => {
  if (stock.isOutOfStock) {
    return (
      <span className="inline-flex items-center rounded-full bg-surface-container-high px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10.5px] font-semibold text-on-surface-variant tabular-nums whitespace-nowrap">
        Habis · 0/{stock.total}
      </span>
    );
  }
  if (stock.borrowed > 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-secondary-container px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10.5px] font-semibold text-on-secondary-container tabular-nums whitespace-nowrap">
        Sisa {stock.available}/{stock.total}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-primary-container px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10.5px] font-semibold text-on-primary-container tabular-nums whitespace-nowrap">
      Tersedia {stock.available}/{stock.total}
    </span>
  );
};

interface EditBookFormProps {
  book: Book;
  onSave: (metadata: ScannedBookMetadata) => void;
}

const EditBookForm: React.FC<EditBookFormProps> = ({ book, onSave }) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: book.title,
    subtitle: book.subtitle ?? '',
    authors: book.authors.map((author) => author.name).join(', '),
    publisher: book.publisher?.name ?? '',
    publicationYear: book.publication_year?.toString() ?? '',
    language: book.language ?? 'en',
    pageCount: book.page_count?.toString() ?? '',
    stockCount: normalizeStockCount(book.stock_count).toString(),
    isbn10: book.isbn_10 ?? '',
    isbn13: book.isbn_13,
    categories: book.categories.map((category) => category.name).join(', '),
    description: book.description ?? '',
    coverUrl: book.cover_url ?? '',
  });

  const setField = (key: keyof typeof form, value: string) => {
    if (validationError) setValidationError(null);
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const parsePositiveInt = (value: string): number | undefined => {
    const parsed = Number(value);
    return value.trim() && Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const isbn13 = normalizeToIsbn13(form.isbn13.trim());
    if (!isValidIsbn(isbn13)) {
      setValidationError('ISBN-13 tidak valid. Periksa kembali digit ISBN.');
      return;
    }
    if (!form.title.trim()) {
      setValidationError('Judul buku wajib diisi.');
      return;
    }
    const parsedStock = parsePositiveInt(form.stockCount);
    if (!parsedStock) {
      setValidationError('Jumlah eksemplar minimal 1.');
      return;
    }
    setValidationError(null);
    onSave({
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || undefined,
      authors: form.authors.split(',').map((name) => name.trim()).filter(Boolean),
      publisher: form.publisher.trim() || undefined,
      publicationYear: parsePositiveInt(form.publicationYear),
      language: form.language.trim() || 'en',
      pageCount: parsePositiveInt(form.pageCount),
      stockCount: parsedStock,
      isbn10: form.isbn10.trim() || undefined,
      isbn13,
      description: form.description.trim() || undefined,
      coverUrl: form.coverUrl.trim() || undefined,
      categories: form.categories.split(',').map((name) => name.trim()).filter(Boolean),
      source: 'manual',
    });
  };

  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-[14px] bg-surface-container border border-transparent text-on-surface focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25';
  const labelClass = 'block text-xs font-medium text-on-surface-variant mb-1';

  return (
    <form id="edit-book-form" onSubmit={submit} className="space-y-3">
      {validationError && (
        <div
          role="alert"
          className="rounded-[10px] bg-error-container px-3.5 py-2.5 text-xs font-medium text-error"
        >
          {validationError}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>Judul</span>
          <input className={inputClass} value={form.title} onChange={(e) => setField('title', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Subjudul</span>
          <input className={inputClass} value={form.subtitle} onChange={(e) => setField('subtitle', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Penulis (pisahkan dengan koma)</span>
          <input className={inputClass} value={form.authors} onChange={(e) => setField('authors', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Penerbit</span>
          <input className={inputClass} value={form.publisher} onChange={(e) => setField('publisher', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}><span className="acronym">ISBN-10</span></span>
          <input className={`${inputClass} font-mono`} value={form.isbn10} onChange={(e) => setField('isbn10', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}><span className="acronym">ISBN-13</span></span>
          <input className={`${inputClass} font-mono`} value={form.isbn13} onChange={(e) => setField('isbn13', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Tahun Terbit</span>
          <input className={`${inputClass} tabular-nums`} value={form.publicationYear} onChange={(e) => setField('publicationYear', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Jumlah Halaman</span>
          <input className={`${inputClass} tabular-nums`} value={form.pageCount} onChange={(e) => setField('pageCount', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Jumlah Eksemplar</span>
          <input type="number" min={1} className={`${inputClass} tabular-nums`} value={form.stockCount} onChange={(e) => setField('stockCount', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Bahasa</span>
          <input className={inputClass} value={form.language} onChange={(e) => setField('language', e.target.value)} />
        </label>
        <label>
          <span className={labelClass}>Kategori (pisahkan dengan koma)</span>
          <input className={inputClass} value={form.categories} onChange={(e) => setField('categories', e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className={labelClass}>URL Sampul</span>
          <input className={inputClass} value={form.coverUrl} onChange={(e) => setField('coverUrl', e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className={labelClass}>Deskripsi</span>
          <textarea
            className={`${inputClass} min-h-24 resize-y`}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
          />
        </label>
      </div>
    </form>
  );
};

interface BookshelfPageProps {
  onNavigateToScanner: () => void;
  onLendBook?: (book: Book) => void;
}

export const BookshelfPage: React.FC<BookshelfPageProps> = ({
  onNavigateToScanner,
  onLendBook,
}) => {
  const { notify } = useToast();
  const currency = LibraryService.getSettings().library_info.currency || 'IDR';
  const [books, setBooks] = useState<Book[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'shelf' | 'grid' | 'table'>('shelf');
  const [viewSlideTick, setViewSlideTick] = useState(0);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedBooks, setArchivedBooks] = useState<Book[]>([]);
  const [archivedLoading, setArchivedLoading] = useState(false);
  const shelfContainerRef = useRef<HTMLDivElement>(null);
  const [booksPerShelf, setBooksPerShelf] = useState<number>(() => {
    if (typeof window === 'undefined') return 5;
    const w = window.innerWidth;
    if (w < 640) return 3;
    if (w < 1024) return 3;
    return Math.min(6, Math.max(4, Math.floor((w - 380) / 162)));
  });

  const handleSelectViewMode = (next: 'shelf' | 'grid' | 'table') => {
    if (next !== viewMode) {
      setViewSlideTick((prev) => prev + 1);
    }
    setViewMode(next);
  };

  // Selected book for detailed inspection modal
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [editingBook, setEditingBook] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    loadBooks();
  }, []);

  useEffect(() => {
    if (!activeBook) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingEdit) {
        setActiveBook(null);
        setEditingBook(false);
        setConfirmingArchive(false);
        setActionError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeBook, savingEdit]);

  const loadBooks = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [data, loanRes] = await Promise.all([
        LibraryService.getAllBooks(),
        LoanService.getLoans().catch(() => ({ loans: [] as LoanRecord[], localFallback: false })),
      ]);
      setBooks(data);
      setLoans(loanRes.loans);
    } catch (err) {
      console.error('Error fetching books:', err);
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat daftar buku.');
    } finally {
      setLoading(false);
    }
  };

  const activeLoanCountMap = useMemo(
    () => getActiveLoanCountByBook(loans),
    [loans],
  );

  const categoryOptions = useMemo(() => buildCategoryOptions(books), [books]);

  const filteredBooks = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const categoryQuery = selectedCategory.toLowerCase();
    return books.filter((book) => {
      const matchesSearch =
        !query ||
        book.title.toLowerCase().includes(query) ||
        book.isbn_13.includes(query) ||
        book.isbn_10?.includes(query) ||
        book.authors.some((a) => a.name.toLowerCase().includes(query));

      const matchesCategory =
        selectedCategory === 'all' ||
        book.categories.some((c) => c.name.toLowerCase() === categoryQuery);

      return matchesSearch && matchesCategory;
    });
  }, [books, searchQuery, selectedCategory]);

  const shelfRows = useMemo(
    () =>
      Array.from(
        { length: Math.ceil(filteredBooks.length / booksPerShelf) },
        (_, shelfIdx) =>
          filteredBooks.slice(
            shelfIdx * booksPerShelf,
            (shelfIdx + 1) * booksPerShelf,
          ),
      ),
    [filteredBooks, booksPerShelf],
  );

  useEffect(() => {
    if (viewMode !== 'shelf' || loading || loadError || filteredBooks.length === 0) return;
    const container = shelfContainerRef.current;
    if (!container) return;

    const computePerShelf = (width: number) => {
      if (width <= 0) return;
      const vw = typeof window !== 'undefined' ? window.innerWidth : width;
      if (vw < 640) {
        setBooksPerShelf((prev) => (prev === 3 ? prev : 3));
        return;
      }
      let itemWidth = 138;
      let gap = 24;
      let min = 4;
      let max = 6;
      const inset = vw < 1024 ? 145 : 194;
      if (vw < 1024) {
        itemWidth = 122;
        gap = 20;
        min = 3;
        max = 4;
      }
      const usableWidth = Math.max(0, width - inset);
      const raw = Math.floor((usableWidth + gap) / (itemWidth + gap));
      const next = Math.min(max, Math.max(min, raw));
      setBooksPerShelf((prev) => (prev === next ? prev : next));
    };

    computePerShelf(container.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        computePerShelf(entry.contentRect.width);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [viewMode, loading, loadError, filteredBooks.length]);

  const { totalCopies, totalAvailableCopies } = useMemo(() => {
    let total = 0;
    let available = 0;
    for (const book of filteredBooks) {
      const stock = getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0);
      total += stock.total;
      available += stock.available;
    }
    return { totalCopies: total, totalAvailableCopies: available };
  }, [filteredBooks, activeLoanCountMap]);

  const loadArchivedBooks = async () => {
    setArchivedLoading(true);
    try {
      setArchivedBooks(await LibraryService.getArchivedBooks());
    } catch (err) {
      console.error('Error fetching archived books:', err);
    } finally {
      setArchivedLoading(false);
    }
  };

  const toggleArchived = () => {
    const next = !showArchived;
    setShowArchived(next);
    if (next) void loadArchivedBooks();
  };

  const handleRestoreBook = async (book: Book) => {
    setActionError(null);
    try {
      const restored = await LibraryService.restoreBook(book.id);
      if (!restored) {
        setActionError('Gagal memulihkan. Mungkin sudah ada buku aktif dengan ISBN yang sama.');
        return;
      }
      await Promise.all([loadArchivedBooks(), loadBooks()]);
      notify({
        tone: 'success',
        title: 'Buku dipulihkan',
        description: `“${book.title}” kembali aktif di rak katalog.`,
      });
    } catch (err) {
      console.error('Error restoring book:', err);
      setActionError('Gagal memulihkan buku. Silakan coba lagi.');
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    setActionError(null);
    const archivedTitle = activeBook?.title;
    try {
      await LibraryService.deleteBook(bookId);
      setActiveBook(null);
      setEditingBook(false);
      setConfirmingArchive(false);
      await loadBooks();
      if (showArchived) await loadArchivedBooks();
      notify({
        tone: 'success',
        title: 'Buku diarsipkan',
        description: archivedTitle ? `“${archivedTitle}” dipindahkan ke arsip.` : 'Buku dipindahkan ke arsip.',
      });
    } catch (err) {
      console.error('Error archiving book:', err);
      setActionError(err instanceof Error ? err.message : 'Gagal mengarsipkan buku. Silakan coba lagi.');
    }
  };

  const openBookDetail = useCallback((book: Book) => {
    setActiveBook(book);
    setEditingBook(false);
    setConfirmingArchive(false);
    setActionError(null);
  }, []);

  const getBookMeta = useCallback(
    (book: Book) => ({
      authorLabel: formatAuthorList(book.authors),
      stock: getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0),
    }),
    [activeLoanCountMap],
  );

  const closeBookDetail = () => {
    setActiveBook(null);
    setEditingBook(false);
    setConfirmingArchive(false);
    setActionError(null);
  };

  const handleSaveEdit = async (metadata: ScannedBookMetadata) => {
    if (!activeBook) return;
    setSavingEdit(true);
    setActionError(null);
    try {
      const updated = await LibraryService.updateBook(activeBook, metadata);
      setActiveBook(updated);
      setEditingBook(false);
      await loadBooks();
      if (showArchived) await loadArchivedBooks();
      notify({
        tone: 'success',
        title: 'Data buku diperbarui',
        description: `“${updated.title}” (${normalizeStockCount(updated.stock_count)} eksemplar).`,
      });
    } catch (err) {
      console.error('Error updating book:', err);
      setActionError('Gagal menyimpan perubahan buku. Silakan coba lagi.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-7 pb-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">
            Rak Buku
          </h1>
          <p className="mt-1 text-[13px] sm:text-[15px] leading-[1.5] text-on-surface-variant tabular-nums">
            {filteredBooks.length} judul · {totalAvailableCopies}/{totalCopies} eksemplar tersedia di rak.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 w-full md:w-auto">
          <div className="relative grid grid-cols-3 items-center bg-surface-container-highest p-1 rounded-full min-h-[48px]">
            <span
              aria-hidden="true"
              className="segmented-pill-indicator"
              style={
                {
                  '--seg-count': 3,
                  '--seg-index': viewMode === 'shelf' ? 0 : viewMode === 'grid' ? 1 : 2,
                } as React.CSSProperties
              }
            >
              <span
                key={viewSlideTick}
                className={viewSlideTick > 0 ? 'segmented-pill-fill is-stretching' : 'segmented-pill-fill'}
              />
            </span>
            <button
              type="button"
              onClick={() => handleSelectViewMode('shelf')}
              className={`relative z-10 min-h-[40px] px-4 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors touch-target-y ${
                viewMode === 'shelf'
                  ? 'text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              title="Tampilan Rak"
            >
              <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline-flex reserve-bold items-center" data-label="Rak">Rak</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectViewMode('grid')}
              className={`relative z-10 min-h-[40px] px-4 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors touch-target-y ${
                viewMode === 'grid'
                  ? 'text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              title="Tampilan Kotak"
            >
              <Grid className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline-flex reserve-bold items-center" data-label="Kotak">Kotak</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectViewMode('table')}
              className={`relative z-10 min-h-[40px] px-4 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors touch-target-y ${
                viewMode === 'table'
                  ? 'text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              title="Tampilan Daftar"
            >
              <List className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline-flex reserve-bold items-center" data-label="Daftar">Daftar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleArchived}
            aria-pressed={showArchived}
            className={`inline-flex min-h-[48px] touch-target-y items-center gap-1.5 px-4 sm:px-5 text-xs font-semibold rounded-full whitespace-nowrap transition-colors ${
              showArchived
                ? 'bg-tertiary-container text-on-tertiary-container hover:bg-tertiary-container-hover'
                : 'bg-surface-container-lowest shadow-[0_1px_2px_rgba(38,41,37,0.06)] hover:bg-surface-container-high text-on-surface'
            }`}
          >
            <Archive className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Arsip</span>
          </button>

          <button
            type="button"
            onClick={onNavigateToScanner}
            className="btn-hero-marigold inline-flex min-h-[48px] items-center gap-1.5 px-5 text-[13px] sm:text-sm font-bold rounded-full whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Tambah buku</span>
          </button>
        </div>
      </div>

      {showArchived && (
        <div className="bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(38,41,37,0.04)] overflow-hidden divide-y divide-outline-variant surface-reveal">
          <div className="flex items-center justify-between px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />
              <h2 className="text-xs font-bold text-on-surface">Arsip buku</h2>
              <span className="text-[11px] text-on-surface-variant tabular-nums">({archivedBooks.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className="inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface touch-target"
            >
              Tutup
            </button>
          </div>
          {actionError && !activeBook && (
            <div role="alert" className="bg-error-container px-4 py-2.5 sm:px-5 text-xs font-medium text-error">
              {actionError}
            </div>
          )}
          {archivedLoading ? (
            <div className="h-16 bg-surface-container-lowest animate-pulse" />
          ) : archivedBooks.length === 0 ? (
            <p className="text-xs text-on-surface-subtle px-4 py-3.5 sm:px-5">Belum ada buku yang diarsipkan.</p>
          ) : (
            archivedBooks.map((book) => (
              <div
                key={book.id}
                className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
              >
                <div className="min-w-0">
                  <div className="book-title text-on-surface">{book.title}</div>
                  <div className="text-[11px] text-on-surface-variant tabular-nums">
                    <span className="font-mono"><span className="acronym">ISBN</span> {book.isbn_13}</span> · diarsipkan{' '}
                    {book.deleted_at ? new Date(book.deleted_at).toLocaleDateString('id-ID') : '-'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreBook(book)}
                  className="inline-flex shrink-0 items-center gap-1.5 min-h-[44px] touch-target px-4 py-2 text-xs font-semibold text-on-primary-container bg-primary-container hover:bg-primary-container-hover rounded-full"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Pulihkan
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-surface-container-lowest border border-outline-variant/85 shadow-[0_1px_3px_rgba(74,56,38,0.05)] focus-within:border-secondary/60 focus-within:ring-2 focus-within:ring-secondary/20 p-1.5 rounded-[22px] transition-[border-color,box-shadow]">
        <div className="relative flex-1">
          <Search className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul, penulis, atau ISBN..."
            className="w-full min-h-[46px] pl-10 pr-11 py-2.5 text-[14px] sm:text-[15px] bg-transparent rounded-full text-on-surface placeholder-on-surface-variant focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => setSearchQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            >
              <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <CategorySelect
            value={selectedCategory}
            options={categoryOptions}
            totalCount={books.length}
            onChange={setSelectedCategory}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-[136/223] bg-surface-container-high rounded-[14px]" />
          ))}
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-[18px] bg-error-container p-5 text-sm text-on-surface">
          <p className="font-bold">Gagal memuat rak buku</p>
          <p className="mt-1 text-xs text-on-surface-variant">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadBooks()}
            className="mt-3 min-h-[46px] rounded-full bg-error px-5 py-2 text-xs font-bold text-on-primary hover:bg-error-hover"
          >
            Coba lagi
          </button>
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="text-center py-12 bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(38,41,37,0.04)] p-6 sm:p-8 max-w-lg mx-auto">
          {books.length === 0 ? (
            <ReadingCornerEmptyIllustration className="mb-3" />
          ) : (
            <EmptySearchIllustration className="mb-3" />
          )}
          <h3 className="text-[15px] sm:text-base font-bold text-on-surface text-balance">
            {books.length === 0 ? 'Rak buku masih kosong' : 'Buku tidak ditemukan'}
          </h3>
          <p className="text-[13px] text-on-surface-subtle max-w-sm mx-auto mt-1 mb-5 leading-[1.55]">
            {books.length === 0
              ? <>Belum ada buku di katalog. Pindai barcode <span className="acronym">ISBN</span> untuk menambahkan buku pertama.</>
              : searchQuery.trim()
              ? `Tidak ada buku yang cocok dengan pencarian “${searchQuery.trim()}” atau kategori yang dipilih.`
              : 'Tidak ada buku yang cocok dengan kata kunci atau kategori yang dipilih.'}
          </p>
          {books.length === 0 ? (
            <button
              type="button"
              onClick={onNavigateToScanner}
              className="btn-hero-marigold min-h-[48px] px-6 text-sm font-bold rounded-full"
            >
              Mulai pindai buku pertama
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="min-h-[48px] px-6 bg-surface-container hover:bg-surface-container-highest text-sm font-semibold rounded-full text-on-surface"
            >
              Hapus filter
            </button>
          )}
        </div>
      ) : viewMode === 'shelf' ? (
        <div ref={shelfContainerRef} className="py-1">
          <WoodenBookshelf
            rows={shelfRows}
            booksPerRow={booksPerShelf}
            getBookMeta={getBookMeta}
            renderStockBadge={renderStockBadge}
            onSelectBook={openBookDetail}
          />
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {filteredBooks.map((book) => {
            const stock = getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0);
            return (
              <button
                type="button"
                key={book.id}
                onClick={() => openBookDetail(book)}
                className="group bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(38,41,37,0.04)] p-3 hover:bg-surface-container-low transition-colors flex flex-col justify-between text-left"
              >
                <div className="w-full">
                  <div className="mb-2 w-full">
                    <BookCard
                      coverUrl={book.cover_url}
                      title={book.title}
                      author={book.authors?.[0]?.name}
                      seed={book.id}
                      unavailable={stock.isOutOfStock}
                      size="md"
                      className="w-full"
                    />
                  </div>

                  <div className="mt-2.5 space-y-0.5">
                    <h3 className="book-title book-title--reserve text-on-surface group-hover:text-on-primary-container">
                      {book.title}
                    </h3>
                    <p className="book-author line-clamp-1">
                      {formatAuthorList(book.authors)}
                    </p>
                  </div>
                </div>

                <div className="mt-2 pt-0.5 flex items-center justify-between gap-2 text-xs font-mono font-normal text-on-surface-variant">
                  <span><span className="acronym">ISBN</span> {book.isbn_13.slice(-5)}</span>
                  <span className="font-sans">{renderStockBadge(stock)}</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="rounded-[18px] overflow-hidden shadow-[0_1px_3px_rgba(38,41,37,0.04)] grid grid-cols-1 sm:grid-cols-2 gap-px bg-outline-variant lg:hidden">
            {filteredBooks.map((book, index) => {
              const stock = getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0);
              const categoryName = book.categories[0]?.name || 'Umum';
              const categorySwatch = getCategorySwatch(categoryName);
              return (
                <button
                  type="button"
                  key={book.id}
                  onClick={() => openBookDetail(book)}
                  aria-label={`Lihat detail ${book.title}`}
                  style={{ '--stagger-index': index } as React.CSSProperties}
                  className="stagger-row group w-full min-h-[44px] bg-surface-container-lowest hover:bg-surface-container-low active:bg-surface-container p-3.5 text-left transition-colors flex items-start gap-3.5 min-w-0"
                >
                  <div className="w-11 shrink-0 pt-0.5">
                    <BookCard
                      coverUrl={book.cover_url}
                      title={book.title}
                      author={book.authors?.[0]?.name}
                      seed={book.id}
                      unavailable={stock.isOutOfStock}
                      size="xs"
                      className="w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="book-title text-on-surface group-hover:text-on-primary-container">
                        {book.title}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${categorySwatch.badgeBg} ${categorySwatch.fg}`}
                      >
                        {categoryName}
                      </span>
                    </div>
                    <p className="book-author line-clamp-1">
                      {formatAuthorList(book.authors)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs text-on-surface-variant">
                      <span className="font-mono tabular-nums text-on-surface-body">
                        {formatIsbn(book.isbn_13)}
                      </span>
                      <span aria-hidden="true">·</span>
                      {renderStockBadge(stock)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(38,41,37,0.04)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-outline-variant text-on-surface-variant font-semibold">
                  <tr>
                    <th className="py-3.5 px-5">Judul & Penulis</th>
                    <th className="py-3.5 px-4 font-mono"><span className="acronym">ISBN-13</span></th>
                    <th className="py-3.5 px-4">Kategori</th>
                    <th className="py-3.5 px-4">Stok</th>
                    <th className="py-3.5 px-4">Penerbit / Tahun</th>
                    <th className="py-3.5 px-4">Ditambahkan</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filteredBooks.map((book, index) => {
                    const stock = getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0);
                    const categoryName = book.categories[0]?.name || 'Umum';
                    const categorySwatch = getCategorySwatch(categoryName);
                    return (
                      <tr
                        key={book.id}
                        tabIndex={0}
                        role="button"
                        aria-label={`Lihat detail ${book.title}`}
                        onClick={() => openBookDetail(book)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openBookDetail(book);
                          }
                        }}
                        style={{ '--stagger-index': index } as React.CSSProperties}
                        className="stagger-row bg-surface-container-lowest hover:bg-surface-container-low cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-5 max-w-[280px]">
                          <div className="book-title text-on-surface">{book.title}</div>
                          <div className="book-author line-clamp-1">
                            {formatAuthorList(book.authors)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-on-surface-body tabular-nums whitespace-nowrap">
                          {formatIsbn(book.isbn_13)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${categorySwatch.badgeBg} ${categorySwatch.fg}`}
                          >
                            {categoryName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {renderStockBadge(stock)}
                        </td>
                        <td className="py-3.5 px-4 text-on-surface-variant max-w-[220px]">
                          {book.publisher?.name || 'Tidak tercatat'} · {book.publication_year || '-'}
                        </td>
                        <td className="py-3.5 px-4 text-on-surface-variant tabular-nums whitespace-nowrap">
                          {formatAddedAt(book.created_at)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openBookDetail(book);
                            }}
                            className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-on-primary-container bg-primary-container hover:bg-primary-container-hover rounded-full touch-target"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeBook && (() => {
        const activeBookStock = getBookStockInfo(activeBook, activeLoanCountMap.get(activeBook.id) ?? 0);
        const modal = (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeBook.title}
          onClick={closeBookDetail}
          className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop-enter"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface-container-lowest rounded-t-[22px] sm:rounded-[18px] shadow-xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden modal-sheet-enter"
          >
            <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 border-b border-outline-variant bg-surface-container-lowest shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-on-primary-container">
                  Detail buku
                </span>
                <span className="text-on-surface-variant">·</span>
                <span className="text-xs text-on-surface-variant font-mono tabular-nums">
                  <span className="acronym">ISBN</span> {activeBook.isbn_13}
                </span>
              </div>
              <button
                type="button"
                aria-label="Tutup detail buku"
                onClick={closeBookDetail}
                className="inline-flex h-10 w-10 touch-target items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-highest"
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto">
              {actionError && (
                <div role="alert" className="rounded-[12px] bg-error-container px-3.5 py-2.5 text-xs font-medium text-error">
                  {actionError}
                </div>
              )}

              {editingBook ? (
                <EditBookForm
                  key={activeBook.id}
                  book={activeBook}
                  onSave={(metadata) => void handleSaveEdit(metadata)}
                />
              ) : (
                <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 modal-follow-through">
                  <div className="w-28 sm:w-36 shrink-0">
                    <BookCard
                      coverUrl={activeBook.cover_url}
                      title={activeBook.title}
                      author={activeBook.authors?.[0]?.name}
                      seed={activeBook.id}
                      unavailable={activeBookStock.isOutOfStock}
                      size="lg"
                    />
                  </div>

                  <div className="flex-1 space-y-2.5">
                    <h2 className="book-title-lg text-on-surface text-balance">
                      {activeBook.title}
                    </h2>
                    {activeBook.subtitle && (
                      <p className="text-[13px] font-normal text-on-surface-subtle">
                        {activeBook.subtitle}
                      </p>
                    )}
                    <p className="text-xs text-on-surface-body">
                      Oleh <span className="font-medium text-on-surface">{formatAuthorList(activeBook.authors)}</span>
                    </p>

                    <div className="border-y border-outline-variant py-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-on-surface-variant">
                      <div>
                        Penerbit:{' '}
                        <span className="font-medium text-on-surface">
                          {activeBook.publisher?.name || 'Belum dicatat'}
                        </span>
                      </div>
                      <div>
                        Tahun:{' '}
                        <span className="font-medium text-on-surface tabular-nums">
                          {activeBook.publication_year || 'Belum dicatat'}
                        </span>
                      </div>
                      <div>
                        Halaman:{' '}
                        <span className="font-medium text-on-surface tabular-nums">
                          {activeBook.page_count || 'Belum dicatat'}
                        </span>
                      </div>
                      <div>
                        Bahasa:{' '}
                        <span className="font-medium text-on-surface uppercase">
                          {activeBook.language || 'ID'}
                        </span>
                      </div>
                      <div>
                        Ditambahkan:{' '}
                        <span className="font-medium text-on-surface tabular-nums">
                          {formatAddedAt(activeBook.created_at)}
                        </span>
                      </div>
                      <div>
                        Persediaan:{' '}
                        <span className="font-medium text-on-surface tabular-nums">
                          {activeBookStock.available}/{activeBookStock.total} eksemplar
                          {activeBookStock.borrowed > 0 ? ` (${activeBookStock.borrowed} dipinjam)` : ''}
                        </span>
                      </div>
                    </div>

                    {activeBook.description && (
                      <p className="pt-1 text-xs text-on-surface-body line-clamp-4 leading-relaxed">
                        {activeBook.description}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:py-3.5 border-t border-outline-variant bg-surface-container-lowest flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              {editingBook ? (
                <>
                  <span className="text-[11px] text-on-surface-subtle">
                    Perubahan akan disimpan ke katalog.
                  </span>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBook(false);
                        setActionError(null);
                      }}
                      disabled={savingEdit}
                      className="min-h-[46px] px-5 bg-surface-container text-xs font-semibold rounded-full text-on-surface hover:bg-surface-container-highest disabled:opacity-[0.38]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      form="edit-book-form"
                      disabled={savingEdit}
                      className="btn-primary-tactile min-h-[46px] px-6 text-xs font-semibold rounded-full disabled:opacity-[0.38]"
                    >
                      {savingEdit ? 'Menyimpan...' : 'Simpan'}
                    </button>
                  </div>
                </>
              ) : confirmingArchive ? (
                <>
                  <span className="text-xs font-semibold text-error">
                    Arsipkan buku ini dari katalog aktif?
                  </span>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmingArchive(false)}
                      className="min-h-[46px] px-5 rounded-full bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBook(activeBook.id)}
                      className="min-h-[46px] px-5 rounded-full bg-error text-on-primary text-xs font-semibold hover:bg-error-hover"
                    >
                      Ya, arsipkan
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingArchive(true)}
                      className="inline-flex min-h-[44px] touch-target-y items-center gap-1.5 rounded-full px-3 text-xs text-error hover:bg-error-container/50 hover:text-error-hover font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>Arsipkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingBook(true)}
                      className="inline-flex min-h-[44px] touch-target-y items-center gap-1.5 rounded-full px-3 text-xs text-on-surface hover:bg-surface-container hover:text-on-primary-container font-semibold"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>Ubah data</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    {onLendBook && (
                      <button
                        type="button"
                        disabled={activeBookStock.isOutOfStock}
                        onClick={() => {
                          const target = activeBook;
                          closeBookDetail();
                          onLendBook(target);
                        }}
                        className={`inline-flex items-center gap-1.5 min-h-[48px] px-5 rounded-full text-xs font-semibold ${
                          activeBookStock.isOutOfStock
                            ? 'bg-surface-container-high text-on-surface-variant opacity-[0.38] cursor-not-allowed'
                            : 'btn-primary-tactile'
                        }`}
                      >
                        <CalendarClock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{activeBookStock.isOutOfStock ? 'Stok habis' : 'Pinjamkan'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closeBookDetail}
                      className="min-h-[48px] px-5 bg-surface-container text-xs font-semibold rounded-full text-on-surface hover:bg-surface-container-highest"
                    >
                      Tutup
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
      })()}
    </div>
  );
};
