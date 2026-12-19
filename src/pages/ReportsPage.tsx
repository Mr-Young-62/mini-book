import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Download,
  Printer,
} from 'lucide-react';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { Book, LoanRecord } from '../types/library';
import { downloadCsv } from '../lib/csv';
import { getLoanStatus, toLocalDateString } from '../lib/loans';
import { getActiveLoanCountByBook, getBookStockInfo, normalizeStockCount } from '../lib/stock';
import { getCategorySwatchByIndex } from '../lib/categoryColor';
import { formatCategoryDisplayName } from '../lib/categoryOptions';
import { EmptyNotesAccent } from '../components/LibraryIllustrations';
import { Skeleton } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';

interface ReportsPageProps {
  onNavigate?: (tab: string) => void;
  onOpenBookshelfCategory?: (category: string) => void;
  onOpenBook?: (bookId: string, openEdit?: boolean) => void;
}

const REPORT_CATEGORY_PREVIEW_LIMIT = 8;
const REPORT_ATTENTION_PREVIEW_LIMIT = 5;

interface AttentionBook {
  book: Book;
  isOutOfStock: boolean;
  missingTags: string[];
  totalCopies: number;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  onNavigate,
  onOpenBookshelfCategory,
  onOpenBook,
}) => {
  const { notify } = useToast();
  const [books, setBooks] = useState<Book[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loansError, setLoansError] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllAttention, setShowAllAttention] = useState(false);

  useEffect(() => {
    void loadReportsData();
  }, []);

  const loadReportsData = async () => {
    setLoading(true);
    setLoadError(null);
    setLoansError(null);
    try {
      const [booksRes, loansRes] = await Promise.allSettled([
        LibraryService.getAllBooks(),
        LoanService.getLoans(),
      ]);

      if (booksRes.status === 'fulfilled') {
        setBooks(booksRes.value);
      } else {
        const err = booksRes.reason;
        console.error('Error loading reports data:', err);
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat laporan koleksi.');
      }

      if (loansRes.status === 'fulfilled') {
        setLoans(loansRes.value.loans);
      } else {
        const err = loansRes.reason;
        console.error('Error loading loan data:', err);
        setLoans([]);
        setLoansError(err instanceof Error ? err.message : 'Gagal memuat data pinjaman.');
      }
    } finally {
      setLoading(false);
    }
  };

  const { sortedCategories, maxCategoryCount } = useMemo(() => {
    const grouped = new Map<
      string,
      { rawName: string; displayName: string; count: number }
    >();
    for (const book of books) {
      const raw = book.categories[0]?.name?.trim() || 'Umum';
      const key = raw.toLowerCase();
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        grouped.set(key, {
          rawName: raw,
          displayName: formatCategoryDisplayName(raw),
          count: 1,
        });
      }
    }
    const sorted = Array.from(grouped.values()).sort(
      (a, b) =>
        b.count - a.count ||
        a.displayName.localeCompare(b.displayName, 'id', { sensitivity: 'base' }),
    );
    return {
      sortedCategories: sorted,
      maxCategoryCount: sorted[0]?.count ?? 1,
    };
  }, [books]);

  const topCategory = sortedCategories[0];
  const visibleCategories = showAllCategories
    ? sortedCategories
    : sortedCategories.slice(0, REPORT_CATEGORY_PREVIEW_LIMIT);

  const booksWithCover = books.filter((book) => Boolean(book.cover_url?.trim())).length;
  const coverPct = books.length > 0 ? Math.round((booksWithCover / books.length) * 100) : 0;

  const completeMetadataCount = books.filter((book) => {
    const hasAuthor = book.authors.some((author) => {
      const name = author.name.trim().toLowerCase();
      return Boolean(name) && name !== 'unknown author' && name !== 'unknown';
    });
    return hasAuthor && Boolean(book.publisher?.name?.trim());
  }).length;

  const todayStr = toLocalDateString();
  const activeLoans = loans.filter((loan) => getLoanStatus(loan, todayStr) !== 'returned');
  const overdueCount = activeLoans.filter(
    (loan) => getLoanStatus(loan, todayStr) === 'overdue',
  ).length;

  const activeLoanCountMap = useMemo(
    () => getActiveLoanCountByBook(loans),
    [loans],
  );

  const { totalCopies, totalAvailableCopies, outOfStockBooks, incompleteBooks, attentionBooks } =
    useMemo(() => {
      let total = 0;
      let available = 0;
      const outOfStock: Book[] = [];
      const incomplete: Book[] = [];
      const attention: AttentionBook[] = [];

      for (const book of books) {
        const stock = getBookStockInfo(book, activeLoanCountMap.get(book.id) ?? 0);
        total += stock.total;
        available += stock.available;

        if (stock.isOutOfStock) {
          outOfStock.push(book);
        }

        const missingTags: string[] = [];
        const hasValidAuthor = book.authors.some((author) => {
          const name = author.name.trim().toLowerCase();
          return Boolean(name) && name !== 'unknown author' && name !== 'unknown';
        });
        if (!book.cover_url?.trim()) missingTags.push('Sampul');
        if (!hasValidAuthor) missingTags.push('Penulis');
        if (!book.publisher?.name?.trim()) missingTags.push('Penerbit');

        if (missingTags.length > 0) {
          incomplete.push(book);
        }

        if (stock.isOutOfStock || missingTags.length > 0) {
          attention.push({
            book,
            isOutOfStock: stock.isOutOfStock,
            missingTags,
            totalCopies: normalizeStockCount(book.stock_count),
          });
        }
      }

      attention.sort((a, b) => Number(b.isOutOfStock) - Number(a.isOutOfStock));

      return {
        totalCopies: total,
        totalAvailableCopies: available,
        outOfStockBooks: outOfStock,
        incompleteBooks: incomplete,
        attentionBooks: attention,
      };
    }, [books, activeLoanCountMap]);

  const catalogReadyCount = Math.max(0, books.length - incompleteBooks.length);
  const catalogReadyPct =
    books.length > 0 ? Math.round((catalogReadyCount / books.length) * 100) : 0;

  const handleExportCatalogCsv = () => {
    const headers = ['Kategori', 'Jumlah Judul', 'Persentase'];
    const rows = sortedCategories.map((cat) => {
      const pct = books.length > 0 ? Math.round((cat.count / books.length) * 100) : 0;
      return [cat.displayName, String(cat.count), `${pct}%`];
    });
    downloadCsv('meeliefont_laporan_koleksi', headers, rows);
    notify({
      tone: 'success',
      title: 'Laporan CSV diunduh',
      description: `Ringkasan ${sortedCategories.length} kategori koleksi berhasil diekspor.`,
    });
  };

  return (
    <div className="space-y-6 sm:space-y-7 pb-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">
            Laporan Koleksi
          </h1>
          <p className="mt-1 text-[13px] sm:text-[15px] leading-[1.55] text-on-surface-variant">
            Ringkasan katalog, kelengkapan data buku, dan status pinjaman aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCatalogCsv}
            disabled={loading || sortedCategories.length === 0}
            className="inline-flex min-h-[48px] flex-1 sm:flex-initial items-center justify-center gap-2 px-5 bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] hover:bg-surface-container-high text-on-surface text-sm font-semibold rounded-full disabled:opacity-[0.38]"
          >
            <Download className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>
              Unduh <span className="acronym">CSV</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[48px] flex-1 sm:flex-initial items-center justify-center gap-2 px-5 bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] hover:bg-surface-container-high text-on-surface text-sm font-semibold rounded-full"
          >
            <Printer className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {loansError && !loading && (
        <div role="alert" className="rounded-[18px] bg-warning-container px-4 py-3 text-xs font-medium text-on-warning-container">
          Gagal memuat data pinjaman ({loansError}). Angka pinjaman aktif mungkin tidak akurat.
        </div>
      )}

      {/* Asymmetric 2-part summary: Catalog health (7 cols) + Active circulation (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-on-surface-variant">
                Kesehatan Katalog
              </span>
              {loading ? (
                <div className="mt-1.5 flex items-baseline gap-2.5 flex-wrap" aria-hidden="true">
                  <Skeleton tone="strong" className="h-8 sm:h-9 w-16 rounded-[10px]" />
                  <Skeleton className="h-4 w-44 max-w-full rounded-full" />
                </div>
              ) : (
                <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
                  <span className="font-book text-3xl sm:text-[34px] font-semibold leading-none tracking-[-0.025em] text-on-surface tabular-nums">
                    {books.length}
                  </span>
                  <span className="text-sm font-medium text-on-surface-variant tabular-nums">
                    judul · {totalAvailableCopies}/{totalCopies} eksemplar siap pinjam
                  </span>
                </div>
              )}
            </div>
            {!loading && outOfStockBooks.length > 0 && (
              <span className="inline-flex items-center rounded-[10px] bg-secondary-container px-2.5 py-1 text-[11px] font-semibold text-on-secondary-container tabular-nums">
                {outOfStockBooks.length} stok habis
              </span>
            )}
          </div>

          {loading ? (
            <div className="space-y-1.5" aria-hidden="true">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-32 rounded-full" />
                <Skeleton className="h-3 w-24 rounded-full" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ) : books.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-on-surface-subtle">Kelengkapan katalog</span>
                <span className="font-semibold text-on-surface-variant tabular-nums">
                  {catalogReadyCount}/{books.length} lengkap · {catalogReadyPct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Kelengkapan metadata katalog"
                aria-valuenow={catalogReadyPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full rounded-full bg-surface-container-high overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 ease-standard"
                  style={{ width: `${catalogReadyPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 border-t border-outline-variant pt-3.5">
            <div className="min-w-0">
              <span className="block text-xs font-medium text-on-surface-subtle">Kategori aktif</span>
              {loading ? (
                <div className="mt-1 space-y-1.5" aria-hidden="true">
                  <Skeleton tone="strong" className="h-5 w-10 rounded-[8px]" />
                  <Skeleton className="h-3 w-20 max-w-full rounded-full" />
                </div>
              ) : (
                <>
                  <div className="mt-0.5 text-base sm:text-lg font-bold text-tertiary tabular-nums">
                    {sortedCategories.length}
                  </div>
                  <span className="block text-xs text-on-surface-subtle truncate">
                    {topCategory ? `${topCategory.displayName} (${topCategory.count})` : 'Belum ada'}
                  </span>
                </>
              )}
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-medium text-on-surface-subtle">Bersampul</span>
              {loading ? (
                <div className="mt-1 space-y-1.5" aria-hidden="true">
                  <Skeleton tone="strong" className="h-5 w-12 rounded-[8px]" />
                  <Skeleton className="h-3 w-16 max-w-full rounded-full" />
                </div>
              ) : (
                <>
                  <div className="mt-0.5 text-base sm:text-lg font-bold text-sky tabular-nums">
                    {coverPct}%
                  </div>
                  <span className="block text-xs text-on-surface-subtle truncate tabular-nums">
                    {booksWithCover}/{books.length} buku
                  </span>
                </>
              )}
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-medium text-on-surface-subtle">Data lengkap</span>
              {loading ? (
                <div className="mt-1 space-y-1.5" aria-hidden="true">
                  <Skeleton tone="strong" className="h-5 w-14 rounded-[8px]" />
                  <Skeleton className="h-3 w-20 max-w-full rounded-full" />
                </div>
              ) : (
                <>
                  <div className="mt-0.5 text-base sm:text-lg font-bold text-primary tabular-nums">
                    {completeMetadataCount}
                    <span className="text-xs font-normal text-on-surface-variant">/{books.length}</span>
                  </div>
                  <span className="block text-xs text-on-surface-subtle truncate">
                    Penulis &amp; penerbit
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div
          className={`lg:col-span-5 rounded-[18px] p-4 sm:p-5 flex flex-col justify-between gap-4 border ${
            overdueCount > 0
              ? 'bg-warning-container/45 border-warning/25'
              : 'bg-surface-container-low border-outline-variant/80'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-semibold ${
                  overdueCount > 0 ? 'text-on-warning-container' : 'text-on-surface-variant'
                }`}
              >
                Sirkulasi Berjalan
              </span>
              {!loading && overdueCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-[10px] bg-warning px-2.5 py-0.5 text-[11px] font-bold text-on-primary tabular-nums">
                  <AlertTriangle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>{overdueCount} terlambat</span>
                </span>
              )}
            </div>

            {loading ? (
              <div className="mt-2 space-y-2.5" aria-hidden="true">
                <div className="flex items-baseline gap-2">
                  <Skeleton tone="strong" className="h-8 sm:h-9 w-12 rounded-[10px]" />
                  <Skeleton className="h-4 w-28 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-full rounded-full" />
                <Skeleton className="h-3.5 w-3/4 rounded-full" />
              </div>
            ) : (
              <>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span
                    className={`font-book text-3xl sm:text-[34px] font-semibold leading-none tracking-[-0.025em] tabular-nums ${
                      overdueCount > 0 ? 'text-on-warning-container' : 'text-on-surface'
                    }`}
                  >
                    {activeLoans.length}
                  </span>
                  <span className="text-sm font-medium text-on-surface-variant">
                    pinjaman aktif
                  </span>
                </div>

                <p className="mt-2 text-xs leading-[1.5] text-on-surface-body">
                  {overdueCount > 0
                    ? `${overdueCount} pinjaman melewati batas pengembalian dan perlu ditindaklanjuti.`
                    : activeLoans.length > 0
                    ? 'Semua pinjaman aktif masih dalam batas waktu pengembalian.'
                    : 'Semua koleksi saat ini berada di tempatnya.'}
                </p>
              </>
            )}
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('loans')}
              className="touch-target-y inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-on-surface shadow-[0_1px_2px_rgba(74,56,38,0.06)] hover:bg-surface-container-high"
            >
              <span>Kelola Pinjaman</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main Reports Content: Category breakdown (7 cols) + Librarian action queue (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden">
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-outline-variant">
            <h2 className="text-[16px] sm:text-[18px] font-semibold tracking-[-0.01em] text-on-surface">
              Koleksi per kategori
            </h2>
            <p className="text-[12px] sm:text-[13px] font-medium text-on-surface-subtle">
              Diurutkan dari jumlah judul terbanyak
            </p>
          </div>

          <div>
            {loading ? (
              <div
                role="status"
                aria-label="Memuat ringkasan kategori"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 sm:p-5"
              >
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={`report-cat-skeleton-${idx}`}
                    className="rounded-[14px] bg-surface-container-low border border-outline-variant/75 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <Skeleton tone="strong" className="h-2.5 w-2.5 shrink-0 rounded-full" />
                        <Skeleton tone="strong" className="h-3.5 w-28 max-w-full rounded-full" />
                      </div>
                      <Skeleton className="h-3 w-16 shrink-0 rounded-full" />
                    </div>
                    <Skeleton className="h-1.5 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div role="alert" className="m-4 rounded-[12px] bg-error-container p-3.5 text-[15px] text-on-surface space-y-2">
                <p className="font-semibold">Gagal memuat laporan: {loadError}</p>
                <button
                  type="button"
                  onClick={() => void loadReportsData()}
                  className="min-h-[46px] rounded-full bg-error px-5 text-xs font-bold text-on-primary hover:bg-error-hover"
                >
                  Coba lagi
                </button>
              </div>
            ) : sortedCategories.length === 0 ? (
              <div className="flex items-center gap-3.5 px-4 py-5 sm:px-5 text-[13px] sm:text-[14px] leading-[1.55] text-on-surface-subtle">
                <EmptyNotesAccent />
                <p>
                  Belum ada buku yang dicatat. Tambahkan buku lewat menu Pindai <span className="acronym">ISBN</span> untuk melihat ringkasan di sini.
                </p>
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 sm:p-5">
                  {visibleCategories.map((cat, index) => {
                    const pct = books.length > 0 ? Math.round((cat.count / books.length) * 100) : 0;
                    const barPct = Math.max(14, Math.round((cat.count / maxCategoryCount) * 100));
                    const swatch = getCategorySwatchByIndex(index);
                    const content = (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 min-w-0 font-semibold text-[13px] text-on-surface">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${swatch.dotBg}`}
                              aria-hidden="true"
                            />
                            <span className="truncate" title={cat.displayName}>
                              {cat.displayName}
                            </span>
                          </span>
                          <span className="text-[11.5px] font-semibold text-on-surface-variant tabular-nums shrink-0">
                            {cat.count} judul · {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full overflow-hidden bg-surface-container-high/80">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ease-standard ${swatch.barBg}`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </>
                    );

                    if (onOpenBookshelfCategory) {
                      return (
                        <button
                          key={cat.rawName}
                          type="button"
                          onClick={() => onOpenBookshelfCategory(cat.rawName)}
                          style={{ '--stagger-index': index } as React.CSSProperties}
                          className="stagger-row rounded-[14px] bg-surface-container-low border border-outline-variant/75 hover:bg-surface-container hover:border-secondary/50 p-3 text-left transition-colors space-y-2"
                        >
                          {content}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={cat.rawName}
                        style={{ '--stagger-index': index } as React.CSSProperties}
                        className="stagger-row rounded-[14px] bg-surface-container-low border border-outline-variant/75 p-3 space-y-2"
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>

                {sortedCategories.length > REPORT_CATEGORY_PREVIEW_LIMIT && (
                  <div className="border-t border-outline-variant px-4 py-3 sm:px-5 flex items-center justify-between gap-2 bg-surface-container-lowest">
                    <span className="text-xs text-on-surface-variant tabular-nums">
                      Menampilkan {visibleCategories.length} dari {sortedCategories.length} kategori
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((prev) => !prev)}
                      className="min-h-[38px] touch-target-y rounded-full bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                    >
                      {showAllCategories
                        ? 'Ringkas kategori'
                        : `Lihat semua (${sortedCategories.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface-container-low border border-outline-variant/80 rounded-[18px] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-outline-variant">
            <div>
              <h2 className="text-[16px] sm:text-[18px] font-semibold tracking-[-0.01em] text-on-surface">
                Perlu Perhatian
              </h2>
              <p className="text-[12px] sm:text-[13px] font-medium text-on-surface-subtle">
                {attentionBooks.length > 0
                  ? `${outOfStockBooks.length} stok habis · ${incompleteBooks.length} data kurang lengkap`
                  : 'Kondisi metadata dan stok katalog'}
              </p>
            </div>
            {onNavigate && books.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('books')}
                className="touch-target-y inline-flex min-h-[38px] items-center rounded-full px-3.5 py-1.5 text-xs font-semibold text-on-primary-container hover:bg-primary-container/60 hover:text-primary"
              >
                Buka Rak Buku
              </button>
            )}
          </div>

          {loading ? (
            <div
              role="status"
              aria-label="Memeriksa kelengkapan data"
              className="divide-y divide-outline-variant"
            >
              {[1, 2, 3].map((idx) => (
                <div key={`attention-skeleton-${idx}`} className="px-4 py-3 sm:px-5 space-y-2">
                  <Skeleton tone="strong" className="h-3.5 w-3/4 rounded-full" />
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-5 w-24 rounded-[8px]" />
                    <Skeleton className="h-5 w-20 rounded-[8px]" />
                  </div>
                </div>
              ))}
            </div>
          ) : attentionBooks.length === 0 ? (
            <div className="flex items-center gap-3.5 px-4 py-5 sm:px-5 text-[13px] leading-[1.55] text-on-surface-subtle">
              {books.length === 0 ? (
                <EmptyNotesAccent />
              ) : (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.6} aria-hidden="true" />
              )}
              <p>
                {books.length === 0
                  ? 'Daftar buku yang stoknya habis atau datanya belum lengkap akan muncul di sini.'
                  : 'Semua buku memiliki sampul, penulis, penerbit, dan persediaan di rak.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant">
              {((showAllAttention
                ? attentionBooks
                : attentionBooks.slice(0, REPORT_ATTENTION_PREVIEW_LIMIT))).map(({ book, isOutOfStock, missingTags, totalCopies: bookCopies }, index) => {
                const body = (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="book-title text-on-surface min-w-0">
                        {book.title}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isOutOfStock && (
                          <span className="rounded-[8px] bg-surface-container-highest px-2 py-0.5 text-[10.5px] font-semibold text-on-surface-variant tabular-nums">
                            Habis · 0/{bookCopies}
                          </span>
                        )}
                        {onOpenBook && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-on-primary-container group-hover:text-primary">
                            <span>{missingTags.length > 0 ? 'Lengkapi' : 'Detail'}</span>
                            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>
                    {missingTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-on-surface-subtle">Belum diisi:</span>
                        {missingTags.map((tag) => {
                          const tagTone =
                            tag === 'Sampul'
                              ? 'bg-tertiary-container text-on-tertiary-container'
                              : tag === 'Penulis'
                              ? 'bg-sky-container text-on-sky-container'
                              : 'bg-secondary-container text-on-secondary-container';
                          return (
                            <span
                              key={tag}
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${tagTone}`}
                            >
                              {tag}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </>
                );

                if (onOpenBook) {
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => onOpenBook(book.id, missingTags.length > 0)}
                      style={{ '--stagger-index': index } as React.CSSProperties}
                      className="stagger-row group w-full text-left px-4 py-3 sm:px-5 space-y-1.5 hover:bg-surface-container transition-colors"
                    >
                      {body}
                    </button>
                  );
                }

                return (
                  <div
                    key={book.id}
                    style={{ '--stagger-index': index } as React.CSSProperties}
                    className="stagger-row px-4 py-3 sm:px-5 space-y-1.5"
                  >
                    {body}
                  </div>
                );
              })}
              {attentionBooks.length > REPORT_ATTENTION_PREVIEW_LIMIT && (
                <div className="px-4 py-3 sm:px-5 flex items-center justify-between gap-2 bg-surface-container-lowest">
                  <span className="text-xs text-on-surface-subtle tabular-nums">
                    Menampilkan {showAllAttention ? attentionBooks.length : REPORT_ATTENTION_PREVIEW_LIMIT} dari {attentionBooks.length} buku
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllAttention((prev) => !prev)}
                    className="no-print min-h-[38px] touch-target-y rounded-full bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                  >
                    {showAllAttention
                      ? 'Ringkas daftar'
                      : `Lihat semua (${attentionBooks.length})`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
