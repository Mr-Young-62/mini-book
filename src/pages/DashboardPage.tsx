import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  QrCode,
  Search,
  BookMarked,
  Library,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Palette,
  Briefcase,
  LayoutGrid,
  CalendarClock,
  AlertTriangle,
  X,
} from 'lucide-react';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { ActivityLog, Book, LoanRecord, UserRole } from '../types/library';
import { formatAuthorList } from '../lib/books';
import { getLoanDuration, getLoanStatus, loanStatusLabel, toLocalDateString } from '../lib/loans';
import { getActiveLoanCountByBook, getActiveLoansForBook, getBookStockInfo } from '../lib/stock';
import { BookCard } from '../components/BookCard';
import { StockBadge } from '../components/StockBadge';
import { BookCardSkeleton, Skeleton } from '../components/Skeleton';
import { getCategorySwatchByIndex } from '../lib/categoryColor';
import { formatCategoryDisplayName } from '../lib/categoryOptions';
import { useSearchShortcut } from '../hooks/useSearchShortcut';
import { QuickBookModal } from '../components/dashboard/QuickBookModal';
import { RecentActivitySection } from '../components/dashboard/RecentActivitySection';
import {
  EmptySearchIllustration,
  LoanEmptyCardAccent,
  ReadingCornerEmptyIllustration,
} from '../components/LibraryIllustrations';

interface DashboardPageProps {
  userRole: UserRole;
  onNavigate: (tab: string) => void;
  onOpenBookshelf?: (filter?: { search?: string; category?: string }) => void;
  onLendBook?: (book: Book) => void;
}

const getCategoryIcon = (name: string) => {
  const lower = name.toLowerCase();
  if (lower.includes('tech') || lower.includes('comp') || lower.includes('code')) return Cpu;
  if (lower.includes('design') || lower.includes('art')) return Palette;
  if (lower.includes('busi') || lower.includes('econ') || lower.includes('money')) return Briefcase;
  if (lower.includes('fic') || lower.includes('novel') || lower.includes('lit')) return BookOpen;
  return BookMarked;
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  userRole,
  onNavigate,
  onOpenBookshelf,
  onLendBook,
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Track loan-loading failure separately from a successful empty result.
  const [loansError, setLoansError] = useState<string | null>(null);
  const [libraryName, setLibraryName] = useState('Perpustakaan MeelieFont');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useSearchShortcut(searchInputRef, !selectedBook);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setLoansError(null);
    try {
      // allSettled so a loan-loading failure is surfaced separately and
      // never disguised as zero active loans.
      const [booksRes, logsRes, loansRes] = await Promise.allSettled([
        LibraryService.getAllBooks(),
        userRole === 'Member' ? Promise.resolve([] as ActivityLog[]) : LibraryService.getLogs(),
        LoanService.getLoans(),
      ]);

      if (booksRes.status === 'fulfilled') {
        setBooks(booksRes.value);
      } else {
        throw booksRes.reason;
      }

      setLogs(logsRes.status === 'fulfilled' ? logsRes.value : []);
      if (logsRes.status === 'rejected') {
        console.error('Error loading activity logs:', logsRes.reason);
      }

      if (loansRes.status === 'fulfilled') {
        setLoans(loansRes.value.loans);
      } else {
        const err = loansRes.reason;
        console.error('Error loading loan data:', err);
        setLoans([]);
        setLoansError(err instanceof Error ? err.message : 'Gagal memuat data pinjaman.');
      }

      const settings = LibraryService.getSettings();
      setLibraryName(settings.library_info?.name || 'Perpustakaan MeelieFont');
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data perpustakaan.');
    } finally {
      setLoading(false);
    }
  }, [userRole]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const bookTitleById = useMemo(
    () => new Map(books.map((book) => [book.id, book.title])),
    [books],
  );

  const categories = useMemo(() => {
    const counts = new Map<
      string,
      { rawName: string; displayName: string; count: number; coverUrl?: string }
    >();
    books.forEach((book) => {
      const rawName = book.categories[0]?.name?.trim() || 'Umum';
      const key = rawName.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.coverUrl && book.cover_url) existing.coverUrl = book.cover_url;
      } else {
        counts.set(key, {
          rawName,
          displayName: formatCategoryDisplayName(rawName),
          count: 1,
          coverUrl: book.cover_url,
        });
      }
    });
    return Array.from(counts.values())
      .sort(
        (a, b) =>
          b.count - a.count ||
          a.displayName.localeCompare(b.displayName, 'id', { sensitivity: 'base' }),
      )
      .slice(0, 8);
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...books]
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
      .filter((book) => {
        const matchesCat =
          selectedCategory === 'all' ||
          book.categories.some((c) => c.name.toLowerCase() === selectedCategory.toLowerCase()) ||
          (selectedCategory === 'Umum' && book.categories.length === 0);
        if (!matchesCat) return false;
        if (!q) return true;
        return (
          book.title.toLowerCase().includes(q) ||
          book.isbn_13.includes(q) ||
          book.authors.some((a) => a.name.toLowerCase().includes(q))
        );
      });
  }, [books, searchQuery, selectedCategory]);

  const featuredBooks = useMemo(() => filteredBooks.slice(0, 8), [filteredBooks]);

  const todayStr = toLocalDateString();
  const activeLoans = useMemo(
    () =>
      loans
        .map((loan) => ({
          loan,
          status: getLoanStatus(loan, todayStr),
          duration: getLoanDuration(loan, todayStr),
        }))
        .filter((item) => item.status !== 'returned')
        .sort((a, b) => {
          if (a.status === 'overdue' && b.status !== 'overdue') return -1;
          if (b.status === 'overdue' && a.status !== 'overdue') return 1;
          return a.loan.due_date.localeCompare(b.loan.due_date);
        }),
    [loans, todayStr],
  );
  const overdueCount = useMemo(
    () => activeLoans.filter((item) => item.status === 'overdue').length,
    [activeLoans],
  );
  const activeLoanCountMap = useMemo(
    () => getActiveLoanCountByBook(loans),
    [loans],
  );

  const scrollCarousel = (direction: 'left' | 'right') => {
    const container = carouselRef.current;
    if (!container) return;
    const firstCard = container.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(container).columnGap) || 16;
    const step = (firstCard?.offsetWidth ?? 168) + gap;
    container.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() && selectedCategory === 'all') {
      onNavigate('books');
    }
  };

  return (
    <div className="space-y-8 sm:space-y-9 pb-6">
      {loadError && (
        <div role="alert" className="rounded-[18px] bg-error-container p-4 sm:p-5 text-[15px] leading-[1.5] text-on-surface">
          <p className="font-semibold">Gagal memuat data perpustakaan</p>
          <p className="mt-1 text-[13px] font-medium text-on-surface-variant">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="mt-3 min-h-[48px] rounded-full bg-error px-6 text-xs font-bold text-on-primary hover:bg-error-hover"
          >
            Coba lagi
          </button>
        </div>
      )}

      {loansError && !loading && (
        <div role="alert" className="rounded-[18px] bg-warning-container px-4 py-3 text-xs font-medium text-on-warning-container">
          Gagal memuat data pinjaman ({loansError}). Status pinjaman &amp; ketersediaan mungkin tidak akurat.
        </div>
      )}

      {/* Header + Search + Category Strip */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="page-title">
              {libraryName}
            </h1>
            <p className="mt-1.5 text-[13px] sm:text-[15px] leading-[1.55] text-on-surface-variant">
              Cari koleksi, saring per kategori, atau tambah buku lewat pindai <span className="acronym">ISBN</span>.
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-tertiary-container px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-on-tertiary-container">
            <Library className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-tertiary" strokeWidth={1.5} aria-hidden="true" />
            {loading ? (
              <Skeleton className="h-3.5 w-24 rounded-full" />
            ) : (
              <>
                <span className="tabular-nums font-semibold">{books.length}</span>
                <span>buku tercatat</span>
              </>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2 sm:max-w-2xl"
        >
          <div className="relative flex flex-1 min-w-0 items-center h-[50px] sm:h-[52px] rounded-full bg-surface-container-lowest border border-outline-variant/85 shadow-[0_1px_3px_rgba(74,56,38,0.05)] px-4 focus-within:border-secondary/60 focus-within:ring-2 focus-within:ring-secondary/20 transition-[border-color,box-shadow]">
            <Search
              className="pointer-events-none h-[18px] w-[18px] shrink-0 text-on-surface-variant"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, penulis, atau ISBN..."
              className="w-full min-w-0 bg-transparent pl-2.5 pr-2 text-[14px] sm:text-[15px] text-on-surface placeholder-on-surface-variant focus:outline-none"
            />
            {!searchQuery && (
              <kbd
                aria-hidden="true"
                className="hidden lg:inline-flex items-center justify-center h-6 min-w-[24px] px-1.5 rounded-[6px] bg-surface-container text-[11px] font-mono font-semibold text-on-surface-variant shrink-0 pointer-events-none"
              >
                /
              </kbd>
            )}
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus kata kunci"
                onClick={() => setSearchQuery('')}
                className="inline-flex h-9 w-9 touch-target shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              >
                <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            aria-label="Cari buku"
            className="btn-primary-tactile inline-flex h-[50px] w-[50px] sm:h-[52px] sm:w-auto sm:px-7 shrink-0 items-center justify-center gap-2 rounded-full text-[14px] sm:text-[15px] font-semibold"
          >
            <Search className="h-[18px] w-[18px] sm:hidden" strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden sm:inline">Cari</span>
          </button>
        </form>

        {/* Horizontal Category Tiles */}
        {(loading || categories.length > 0) && (
          <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-1.5 sm:gap-2 overflow-x-auto px-4 pt-1 no-scrollbar sm:mx-0 sm:scroll-px-0 sm:px-0">
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className="group flex min-w-[64px] max-w-[74px] sm:min-w-[72px] sm:max-w-[82px] shrink-0 snap-start flex-col items-center gap-1.5 px-0.5 text-center"
            >
              <span
                className={`category-tile-squash flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-[20px] ${
                  selectedCategory === 'all'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.05)] text-primary group-hover:bg-surface-container-high'
                }`}
              >
                <LayoutGrid className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <span
                className={`line-clamp-1 w-full text-[11.5px] sm:text-[12.5px] font-semibold ${
                  selectedCategory === 'all' ? 'text-on-surface' : 'text-on-surface-variant'
                }`}
              >
                Semua
              </span>
            </button>

            {loading
              ? [1, 2, 3, 4, 5].map((item) => (
                  <div
                    key={`cat-skeleton-${item}`}
                    aria-hidden="true"
                    className="flex min-w-[64px] max-w-[74px] sm:min-w-[72px] sm:max-w-[82px] shrink-0 snap-start flex-col items-center gap-1.5 px-0.5 text-center"
                  >
                    <Skeleton tone="strong" className="h-14 w-14 sm:h-16 sm:w-16 rounded-[20px]" />
                    <Skeleton className="h-3 w-12 rounded-full" />
                  </div>
                ))
              : categories.map((cat, idx) => {
              const CatIcon = getCategoryIcon(cat.rawName);
              const isSelected = selectedCategory.toLowerCase() === cat.rawName.toLowerCase();
              const swatch = getCategorySwatchByIndex(idx + 1);
              return (
                <button
                  key={cat.rawName.toLowerCase()}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(isSelected ? 'all' : cat.rawName)}
                  className="group flex min-w-[64px] max-w-[74px] sm:min-w-[72px] sm:max-w-[82px] shrink-0 snap-start flex-col items-center gap-1.5 px-0.5 text-center"
                >
                  <span
                    className={`category-tile-squash flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-[20px] ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : `${swatch.tileBg} ${swatch.fg}`
                    }`}
                  >
                    <CatIcon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span
                    className={`line-clamp-1 w-full text-[11.5px] sm:text-[12.5px] font-semibold ${
                      isSelected ? 'text-on-surface' : 'text-on-surface-variant'
                    }`}
                  >
                    {cat.displayName}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Primary Focus: Featured Book Carousel with Subtle Shelf Ledge */}
      <section className="space-y-4 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[16px] sm:text-[19px] font-semibold tracking-[-0.01em] leading-[1.3] text-on-surface">
              {searchQuery || selectedCategory !== 'all'
                ? `Hasil pencarian (${filteredBooks.length})`
                : 'Baru ditambahkan'}
            </h2>
            {(searchQuery || selectedCategory !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="min-h-[38px] rounded-full bg-primary-container px-4 py-1.5 text-[12px] font-semibold text-on-primary-container hover:bg-primary-container-hover touch-target-y"
              >
                Atur ulang
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onOpenBookshelf
                  ? onOpenBookshelf({
                      search: searchQuery.trim() || undefined,
                      category: selectedCategory !== 'all' ? selectedCategory : undefined,
                    })
                  : onNavigate('books')
              }
              className="inline-flex min-h-[44px] touch-target-y items-center rounded-full bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] px-4 text-[12px] sm:text-[13px] font-semibold text-on-surface hover:bg-surface-container-high"
            >
              Lihat semua
            </button>
            {featuredBooks.length > 0 && (
              <>
                <button
                  type="button"
                  aria-label="Geser ke kiri"
                  onClick={() => scrollCarousel('left')}
                  className="hidden sm:inline-flex h-11 w-11 touch-target items-center justify-center rounded-full bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] text-on-surface hover:bg-surface-container-high"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Geser ke kanan"
                  onClick={() => scrollCarousel('right')}
                  className="hidden sm:inline-flex h-11 w-11 touch-target items-center justify-center rounded-full bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] text-on-surface hover:bg-surface-container-high"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        {loading ? (
          <div role="status" aria-label="Memuat koleksi buku">
            <div className="-mx-4 flex gap-4 sm:gap-5 overflow-hidden px-4 pt-1 sm:mx-0 sm:px-0">
              {[1, 2, 3, 4, 5].map((i) => (
                <BookCardSkeleton
                  key={i}
                  className="w-[124px] sm:w-[152px] md:w-[164px] shrink-0 pb-3"
                />
              ))}
            </div>
            <div className="h-px w-full bg-outline-variant" aria-hidden="true" />
          </div>
        ) : featuredBooks.length === 0 ? (
          <div className="rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-6 sm:p-8 text-center">
            {books.length === 0 ? (
              <ReadingCornerEmptyIllustration compact className="mb-3" />
            ) : (
              <EmptySearchIllustration className="mb-3" />
            )}
            <p className="text-[15px] sm:text-[16px] font-semibold text-on-surface text-balance">
              {books.length === 0 ? 'Belum ada buku di rak' : 'Tidak ada buku yang cocok'}
            </p>
            <p className="mt-1 text-[13px] sm:text-[14px] leading-[1.55] text-on-surface-subtle">
              {books.length === 0
                ? <>Mulai dengan memindai barcode <span className="acronym">ISBN</span> atau isi data buku manual.</>
                : searchQuery.trim()
                ? `Tidak ada hasil untuk “${searchQuery.trim()}”. Coba kata kunci lain atau pilih kategori “Semua”.`
                : 'Coba kata kunci lain atau pilih kategori “Semua”.'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (books.length === 0) {
                  onNavigate('scanner');
                } else {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }
              }}
              className={`mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 text-sm ${
                books.length === 0 ? 'btn-hero-marigold font-bold' : 'btn-primary-tactile font-semibold'
              }`}
            >
              {books.length === 0 ? (
                <>
                  <QrCode className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    Pindai <span className="acronym">ISBN</span>
                  </span>
                </>
              ) : (
                <span>Tampilkan semua</span>
              )}
            </button>
          </div>
        ) : (
          <div>
            <div
              ref={carouselRef}
              className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 sm:gap-5 overflow-x-auto overscroll-x-contain px-4 pt-1 no-scrollbar sm:mx-0 sm:scroll-px-0 sm:px-0"
            >
              {featuredBooks.map((book) => {
                const authorsLabel = formatAuthorList(book.authors);
                const stock = getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0);
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => setSelectedBook(book)}
                    className="group w-[124px] sm:w-[152px] md:w-[164px] shrink-0 snap-start snap-always pb-3 text-left"
                  >
                    <BookCard
                      coverUrl={book.cover_url}
                      title={book.title}
                      author={authorsLabel}
                      seed={book.id}
                      unavailable={stock.isOutOfStock}
                      size="md"
                      priority
                    />
                    <div className="mt-2.5 px-0.5 space-y-1">
                      <h3 className="book-title book-title--reserve text-on-surface group-hover:text-on-primary-container">
                        {book.title}
                      </h3>
                      <p className="book-author line-clamp-1">
                        {authorsLabel}
                      </p>
                      <StockBadge stock={stock} compact />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="h-px w-full bg-outline-variant" aria-hidden="true" />
          </div>
        )}
      </section>

      {/* Secondary Focus: iOS Grouped Loan Summary */}
      <section
        className={`relative overflow-hidden rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] grid lg:grid-cols-[0.9fr_1.1fr] divide-y lg:divide-y-0 lg:divide-x divide-outline-variant ${
          overdueCount > 0 ? 'ring-1 ring-warning/25' : ''
        }`}
      >
        <div className="p-4 sm:p-5 space-y-2.5 flex flex-col justify-center">
          {loading ? (
            <div className="space-y-2.5" aria-hidden="true">
              <Skeleton tone="strong" className="h-5 w-48 max-w-full rounded-full" />
              <Skeleton className="h-3.5 w-full rounded-full" />
              <Skeleton className="h-3.5 w-4/5 rounded-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] sm:text-[19px] font-semibold tracking-[-0.01em] leading-[1.3] text-on-surface">
                  {activeLoans.length > 0
                    ? `${activeLoans.length} pinjaman sedang berjalan`
                    : 'Pemantauan pinjaman barang'}
                </h2>
                {overdueCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-[10px] bg-warning-container px-2.5 py-0.5 text-[11px] font-semibold text-on-warning-container">
                    <AlertTriangle className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    <span>{overdueCount} terlambat</span>
                  </span>
                )}
              </div>
              <p className="text-[13px] sm:text-[14.5px] leading-[1.55] text-on-surface-subtle">
                {overdueCount > 0
                  ? `${overdueCount} pinjaman sudah melewati batas pengembalian. Segera periksa di menu Pinjaman.`
                  : activeLoans.length > 0
                  ? 'Pantau nama peminjam, lama peminjaman, dan tenggat pengembalian barang secara langsung.'
                  : 'Catat barang atau buku yang dipinjam agar durasi dan tanggal kembalinya selalu terpantau.'}
              </p>
            </>
          )}
          <div className="pt-1.5 grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('loans')}
              className="btn-primary-tactile inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full px-5 text-[13.5px] sm:text-sm font-semibold"
            >
              <CalendarClock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Kelola pinjaman</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('books')}
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center rounded-full bg-surface-container px-5 text-[13.5px] sm:text-sm font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              Buka Rak Buku
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-center">
          {loading ? (
            <div
              role="status"
              aria-label="Memuat ringkasan pinjaman"
              className="divide-y divide-outline-variant"
            >
              {[1, 2, 3].map((idx) => (
                <div
                  key={`loan-skeleton-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton tone="strong" className="h-3.5 w-3/4 rounded-full" />
                    <Skeleton className="h-3 w-1/2 rounded-full" />
                  </div>
                  <Skeleton className="h-6 w-20 shrink-0 rounded-[10px]" />
                </div>
              ))}
            </div>
          ) : activeLoans.length === 0 ? (
            <div className="flex items-center justify-between gap-4 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] sm:text-[15px] font-semibold text-on-surface">Belum ada pinjaman aktif</p>
                <p className="mt-1 text-[12.5px] sm:text-[13px] font-medium leading-[1.5] text-on-surface-subtle">
                  Semua barang berada di tempatnya. Gunakan menu Pinjaman saat ada peminjaman baru.
                </p>
              </div>
              <LoanEmptyCardAccent className="hidden sm:flex" />
            </div>
          ) : (
            <div className="divide-y divide-outline-variant">
              {activeLoans.slice(0, 3).map(({ loan, status, duration }, index) => (
                <button
                  key={loan.id}
                  type="button"
                  onClick={() => onNavigate('loans')}
                  style={{ '--stagger-index': index } as React.CSSProperties}
                  className="stagger-row flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left transition-colors hover:bg-surface-container-low"
                >
                  <div className="min-w-0 flex-1">
                    <div className="book-title text-on-surface">
                      {loan.item_name}
                    </div>
                    <div className="book-author truncate">
                      {loan.borrower_name} · {duration.durationLabel}
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-[10px] px-2.5 py-1 text-[12px] font-semibold ${
                      status === 'overdue'
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {status === 'overdue' && (
                      <AlertTriangle className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    )}
                    <span>{loanStatusLabel[status]}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <RecentActivitySection
        logs={logs}
        bookTitleById={bookTitleById}
        loading={loading}
      />

      <QuickBookModal
        book={selectedBook}
        activeLoanCount={selectedBook ? (activeLoanCountMap.get(selectedBook.id) ?? 0) : 0}
        activeLoans={selectedBook ? getActiveLoansForBook(loans, selectedBook.id) : []}
        onClose={() => setSelectedBook(null)}
        onLendBook={onLendBook}
        onOpenBookshelf={() => onNavigate('books')}
        onOpenLoans={() => onNavigate('loans')}
      />
    </div>
  );
};
