import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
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
import { EmptyNotesAccent } from '../components/LibraryIllustrations';

interface ReportsPageProps {
  onNavigate?: (tab: string) => void;
}

interface AttentionBook {
  book: Book;
  isOutOfStock: boolean;
  missingTags: string[];
  totalCopies: number;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ onNavigate }) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    void loadReportsData();
  }, []);

  const loadReportsData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [allBooks, loanResult] = await Promise.all([
        LibraryService.getAllBooks(),
        LoanService.getLoans().catch(() => ({ loans: [] as LoanRecord[], localFallback: false })),
      ]);
      setBooks(allBooks);
      setLoans(loanResult.loans);
    } catch (err) {
      console.error('Error loading reports data:', err);
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat laporan koleksi.');
    } finally {
      setLoading(false);
    }
  };

  const categoryCounts: Record<string, number> = {};
  books.forEach((book) => {
    const category = book.categories[0]?.name || 'Umum';
    categoryCounts[category] = (categoryCounts[category] || 0) + 1;
  });

  const sortedCategories = Object.entries(categoryCounts).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const topCategory = sortedCategories[0];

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

  const handleExportCatalogCsv = () => {
    const headers = ['Kategori', 'Jumlah Judul', 'Persentase'];
    const rows = sortedCategories.map(([category, count]) => {
      const pct = books.length > 0 ? Math.round((count / books.length) * 100) : 0;
      return [category, String(count), `${pct}%`];
    });
    downloadCsv('meeliefont_laporan_koleksi', headers, rows);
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 px-5 bg-surface-container-lowest shadow-[0_1px_2px_rgba(38,41,37,0.06)] hover:bg-surface-container-high text-on-surface text-sm font-semibold rounded-full"
          >
            <Printer className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Asymmetric 2-part summary: Catalog health (7 cols) + Active circulation (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(38,41,37,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-on-surface-variant">
                Kesehatan Katalog
              </span>
              <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
                <span className="font-book text-3xl sm:text-[34px] font-semibold leading-none tracking-[-0.025em] text-on-surface tabular-nums">
                  {books.length}
                </span>
                <span className="text-sm font-medium text-on-surface-variant tabular-nums">
                  judul · {totalAvailableCopies}/{totalCopies} eksemplar siap pinjam
                </span>
              </div>
            </div>
            {outOfStockBooks.length > 0 && (
              <span className="inline-flex items-center rounded-[10px] bg-secondary-container px-2.5 py-1 text-[11px] font-semibold text-on-secondary-container tabular-nums">
                {outOfStockBooks.length} stok habis
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-outline-variant pt-3.5">
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-on-surface-subtle">Kategori aktif</span>
              <div className="mt-0.5 text-base sm:text-lg font-bold text-tertiary tabular-nums">
                {sortedCategories.length}
              </div>
              <span className="block text-[11px] text-on-surface-subtle truncate">
                {topCategory ? `${topCategory[0]} (${topCategory[1]})` : 'Belum ada'}
              </span>
            </div>

            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-on-surface-subtle">Bersampul</span>
              <div className="mt-0.5 text-base sm:text-lg font-bold text-sky tabular-nums">
                {coverPct}%
              </div>
              <span className="block text-[11px] text-on-surface-subtle truncate tabular-nums">
                {booksWithCover}/{books.length} buku
              </span>
            </div>

            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-on-surface-subtle">Data lengkap</span>
              <div className="mt-0.5 text-base sm:text-lg font-bold text-primary tabular-nums">
                {completeMetadataCount}
                <span className="text-xs font-normal text-on-surface-variant">/{books.length}</span>
              </div>
              <span className="block text-[11px] text-on-surface-subtle truncate">
                Penulis &amp; penerbit
              </span>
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
              {overdueCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-[10px] bg-warning px-2.5 py-0.5 text-[11px] font-bold text-on-primary tabular-nums">
                  <AlertTriangle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>{overdueCount} terlambat</span>
                </span>
              )}
            </div>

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
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('loans')}
              className="touch-target-y inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-on-surface shadow-[0_1px_2px_rgba(38,41,37,0.06)] hover:bg-surface-container-high"
            >
              <span>Kelola Pinjaman</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main Reports Content: Category breakdown (7 cols) + Librarian action queue (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(38,41,37,0.04)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-outline-variant">
            <div>
              <h2 className="text-[16px] sm:text-[18px] font-semibold tracking-[-0.01em] text-on-surface">
                Koleksi per kategori
              </h2>
              <p className="text-[12px] sm:text-[13px] font-medium text-on-surface-subtle">
                Diurutkan dari jumlah judul terbanyak
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCatalogCsv}
              disabled={sortedCategories.length === 0}
              className="touch-target inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-tertiary-container px-4 text-xs font-semibold text-on-tertiary-container hover:bg-tertiary-container-hover disabled:opacity-[0.38]"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>
                Unduh <span className="acronym">CSV</span>
              </span>
            </button>
          </div>

          <div>
            {loading ? (
              <p className="text-[15px] text-on-surface-subtle px-4 py-5 sm:px-5">Memuat ringkasan laporan...</p>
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
              <div className="divide-y divide-outline-variant">
                {sortedCategories.map(([category, count], index) => {
                  const pct = books.length > 0 ? Math.round((count / books.length) * 100) : 0;
                  const swatch = getCategorySwatchByIndex(index);
                  return (
                    <div
                      key={category}
                      style={{ '--stagger-index': index } as React.CSSProperties}
                      className="stagger-row px-4 py-3.5 sm:px-5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[14px]">
                        <span className="inline-flex items-center gap-2 font-semibold text-on-surface truncate">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${swatch.dotBg}`} aria-hidden="true" />
                          <span className="truncate">{category}</span>
                        </span>
                        <span className="text-[12px] sm:text-[13px] font-medium text-on-surface-variant tabular-nums shrink-0">
                          {count} judul · {pct}%
                        </span>
                      </div>
                      <div className={`h-2 w-full rounded-full overflow-hidden ${swatch.trackBg}`}>
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ease-standard ${swatch.barBg}`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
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
            <p className="text-xs text-on-surface-subtle px-4 py-5 sm:px-5">Memeriksa kelengkapan data...</p>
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
              {attentionBooks.slice(0, 5).map(({ book, isOutOfStock, missingTags, totalCopies: bookCopies }, index) => (
                <div
                  key={book.id}
                  style={{ '--stagger-index': index } as React.CSSProperties}
                  className="stagger-row px-4 py-3 sm:px-5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="book-title text-on-surface min-w-0">
                      {book.title}
                    </div>
                    {isOutOfStock && (
                      <span className="shrink-0 rounded-[8px] bg-surface-container-highest px-2 py-0.5 text-[10.5px] font-semibold text-on-surface-variant tabular-nums">
                        Habis · 0/{bookCopies}
                      </span>
                    )}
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
                </div>
              ))}
              {attentionBooks.length > 5 && (
                <div className="px-4 py-2.5 sm:px-5 text-xs font-medium text-on-surface-subtle tabular-nums">
                  +{attentionBooks.length - 5} buku lainnya di Rak Buku.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
