import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  addDaysToDateString,
  formatShortDateId,
  getLoanDuration,
  getLoanStatus,
  toLocalDateString,
} from '../lib/loans';
import { getActiveLoanCountByBook, getBookStockInfo } from '../lib/stock';
import { getSupabaseErrorMessage } from '../lib/errorMessage';
import { useSearchShortcut } from '../hooks/useSearchShortcut';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { Book, LoanRecord, LoanStatus } from '../types/library';
import { Skeleton } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import { LoanFormModal, type PickerMode } from '../components/loans/LoanFormModal';
import { LoanRowCard } from '../components/loans/LoanRowCard';
import {
  EmptyLoansIllustration,
  EmptySearchIllustration,
} from '../components/LibraryIllustrations';

type FilterTab = 'all' | LoanStatus;

interface LoansPageProps {
  initialBook?: Book | null;
  onClearInitialBook?: () => void;
  initialFilterTab?: FilterTab;
  onClearInitialFilter?: () => void;
  onLoansChanged?: (loans: LoanRecord[]) => void;
}

export const LoansPage: React.FC<LoansPageProps> = ({
  initialBook,
  onClearInitialBook,
  initialFilterTab,
  onClearInitialFilter,
  onLoansChanged,
}) => {
  const { notify } = useToast();
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [localFallback, setLocalFallback] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [confirmDeleteLoanId, setConfirmDeleteLoanId] = useState<string | null>(null);
  const [busyLoanId, setBusyLoanId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [pickerMode, setPickerMode] = useState<PickerMode>('catalog');
  const [pickerSlideTick, setPickerSlideTick] = useState(0);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [loanDate, setLoanDate] = useState(() => toLocalDateString());
  const [dueDate, setDueDate] = useState(() =>
    addDaysToDateString(toLocalDateString(), 7),
  );
  const [dueDateTouched, setDueDateTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const loansRef = useRef<LoanRecord[]>(loans);
  loansRef.current = loans;

  useSearchShortcut(searchInputRef, !showForm);

  const recentBorrowers = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const loan of loans) {
      const trimmed = loan.borrower_name.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      names.push(trimmed);
      if (names.length >= 12) break;
    }
    return names;
  }, [loans]);

  const onLoansChangedRef = useRef(onLoansChanged);
  onLoansChangedRef.current = onLoansChanged;

  const loadData = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const [loanResult, bookRows] = await Promise.all([
        LoanService.getLoans(),
        LibraryService.getAllBooks(),
      ]);
      setLoans(loanResult.loans);
      onLoansChangedRef.current?.(loanResult.loans);
      setLocalFallback(loanResult.localFallback);
      setBooks(bookRows);
    } catch (error) {
      setPageError(
        getSupabaseErrorMessage(error, 'Gagal memuat data pinjaman.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!initialFilterTab) return;
    setFilterTab(initialFilterTab);
    onClearInitialFilter?.();
  }, [initialFilterTab, onClearInitialFilter]);

  useEffect(() => {
    if (!initialBook) return;
    const today = toLocalDateString();
    setPickerMode('catalog');
    setSelectedBookId(initialBook.id);
    setItemTitle(initialBook.title);
    setBorrowerName('');
    setLoanDate(today);
    setDueDate(addDaysToDateString(today, 7));
    setDueDateTouched(false);
    setNotes('');
    setFormError(null);
    setShowForm(true);
    onClearInitialBook?.();
  }, [initialBook, onClearInitialBook]);

  const enrichedLoans = useMemo(() => {
    const today = toLocalDateString();
    return loans.map((loan) => ({
      ...loan,
      status: getLoanStatus(loan, today),
      duration: getLoanDuration(loan, today),
    }));
  }, [loans]);

  const counts = useMemo(() => {
    let borrowed = 0;
    let overdue = 0;
    let returned = 0;
    for (const loan of enrichedLoans) {
      if (loan.status === 'returned') returned += 1;
      else if (loan.status === 'overdue') overdue += 1;
      else borrowed += 1;
    }
    return {
      all: enrichedLoans.length,
      active: borrowed + overdue,
      borrowed,
      overdue,
      returned,
    };
  }, [enrichedLoans]);

  const bookById = useMemo(
    () => new Map(books.map((book) => [book.id, book])),
    [books],
  );

  const activeLoanCountMap = useMemo(
    () => getActiveLoanCountByBook(loans),
    [loans],
  );

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedBookId) ?? null,
    [books, selectedBookId],
  );

  const filteredLoans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedLoans.filter((loan) => {
      if (filterTab !== 'all' && loan.status !== filterTab) return false;
      if (!q) return true;
      return (
        loan.item_name.toLowerCase().includes(q) ||
        loan.borrower_name.toLowerCase().includes(q) ||
        (loan.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [enrichedLoans, filterTab, searchQuery]);

  const openNewLoanModal = () => {
    const today = toLocalDateString();
    setPickerMode(books.length > 0 ? 'catalog' : 'manual');
    setPickerSlideTick(0);
    setSelectedBookId('');
    setItemTitle('');
    setBorrowerName('');
    setLoanDate(today);
    setDueDate(addDaysToDateString(today, 7));
    setDueDateTouched(false);
    setNotes('');
    setFormError(null);
    setShowForm(true);
  };

  const handleSelectPickerMode = (mode: PickerMode) => {
    if (mode !== pickerMode) {
      setPickerSlideTick((prev) => prev + 1);
    }
    setPickerMode(mode);
    setFormError(null);
    if (mode === 'manual') {
      setSelectedBookId('');
    }
  };

  const handlePickBook = (book: Book) => {
    if (selectedBookId === book.id) {
      setSelectedBookId('');
      setItemTitle('');
      return;
    }
    setSelectedBookId(book.id);
    setItemTitle(book.title);
    setFormError(null);
  };

  const handleUseQueryAsManual = (query: string) => {
    setPickerMode('manual');
    setSelectedBookId('');
    setItemTitle(query);
    setFormError(null);
  };

  const handleCreateLoan = async (event: React.FormEvent) => {
    event.preventDefault();
    const resolvedTitle =
      pickerMode === 'catalog' && selectedBook
        ? selectedBook.title
        : itemTitle.trim();

    if (!resolvedTitle) {
      setFormError(
        pickerMode === 'catalog'
          ? 'Pilih buku dari rak terlebih dahulu, atau ubah ke Barang Manual.'
          : 'Isi nama buku atau barang yang dipinjam.',
      );
      return;
    }
    if (!borrowerName.trim()) {
      setFormError('Isi nama peminjam terlebih dahulu.');
      return;
    }
    if (!loanDate || !dueDate) {
      setFormError('Lengkapi tanggal peminjaman dan batas pengembalian.');
      return;
    }
    if (dueDate < loanDate) {
      setFormError(
        'Tanggal pengembalian tidak boleh lebih awal dari tanggal pinjam.',
      );
      return;
    }

    if (pickerMode === 'catalog' && selectedBook) {
      const stock = getBookStockInfo(
        selectedBook,
        activeLoanCountMap.get(selectedBook.id) ?? 0,
      );
      if (stock.isOutOfStock) {
        setFormError(
          `Semua eksemplar “${selectedBook.title}” sedang dipinjam (${stock.borrowed}/${stock.total}). Tambah stok di Rak Buku atau tunggu pengembalian.`,
        );
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await LoanService.createLoan({
        book_id:
          pickerMode === 'catalog' && selectedBook
            ? selectedBook.id
            : undefined,
        item_name: resolvedTitle,
        borrower_name: borrowerName.trim(),
        borrowed_at: loanDate,
        due_date: dueDate,
        notes: notes.trim() || undefined,
      });
      const nextLoans = [result.loan, ...loans];
      setLoans(nextLoans);
      onLoansChanged?.(nextLoans);
      setLocalFallback(result.localFallback);
      setShowForm(false);

      let stockHint = '';
      if (pickerMode === 'catalog' && selectedBook) {
        const afterStock = getBookStockInfo(
          selectedBook,
          (activeLoanCountMap.get(selectedBook.id) ?? 0) + 1,
        );
        stockHint = afterStock.isOutOfStock
          ? ' Stok di rak kini habis.'
          : ` Sisa di rak: ${afterStock.available}/${afterStock.total}.`;
      }
      notify({
        tone: 'loan',
        title: 'Peminjaman dicatat',
        description: `${borrowerName.trim()} meminjam “${resolvedTitle}” hingga ${formatShortDateId(dueDate)}.${stockHint}`,
      });
    } catch (error) {
      setFormError(
        getSupabaseErrorMessage(error, 'Gagal menyimpan catatan pinjaman.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkReturned = async (loanId: string) => {
    if (busyLoanId === loanId) return;
    setBusyLoanId(loanId);
    setConfirmDeleteLoanId((cur) => (cur === loanId ? null : cur));
    setPageError(null);
    try {
      const result = await LoanService.markReturned(loanId);
      const nextLoans = loansRef.current.map((row) =>
        row.id === loanId ? result.loan : row,
      );
      setLoans(nextLoans);
      onLoansChanged?.(nextLoans);
      setLocalFallback(result.localFallback);
      notify({
        tone: 'success',
        title: 'Pengembalian berhasil',
        description: `“${result.loan.item_name}” dari ${result.loan.borrower_name} telah kembali ke rak.`,
        durationMs: 7000,
        actionLabel: 'Urungkan',
        onAction: () => {
          void handleReopenLoan(loanId);
        },
      });
    } catch (error) {
      const message = getSupabaseErrorMessage(
        error,
        'Gagal menandai pinjaman dikembalikan.',
      );
      setPageError(message);
      notify({
        tone: 'error',
        title: 'Gagal mencatat pengembalian',
        description: message,
      });
    } finally {
      setBusyLoanId((cur) => (cur === loanId ? null : cur));
    }
  };

  const handleReopenLoan = async (loanId: string) => {
    if (busyLoanId === loanId) return;
    setBusyLoanId(loanId);
    setConfirmDeleteLoanId((cur) => (cur === loanId ? null : cur));
    setPageError(null);
    try {
      const result = await LoanService.reopenLoan(loanId);
      const nextLoans = loansRef.current.map((row) =>
        row.id === loanId ? result.loan : row,
      );
      setLoans(nextLoans);
      onLoansChanged?.(nextLoans);
      setLocalFallback(result.localFallback);
      notify({
        tone: 'loan',
        title: 'Status pinjaman dibuka ulang',
        description: `“${result.loan.item_name}” kembali tercatat sedang dipinjam.`,
      });
    } catch (error) {
      const message = getSupabaseErrorMessage(
        error,
        'Gagal membuka ulang status pinjaman.',
      );
      setPageError(message);
      notify({
        tone: 'error',
        title: 'Gagal membuka ulang pinjaman',
        description: message,
      });
    } finally {
      setBusyLoanId((cur) => (cur === loanId ? null : cur));
    }
  };

  const handleDeleteLoan = async (loanId: string) => {
    if (busyLoanId === loanId) return;
    const target = loansRef.current.find((row) => row.id === loanId);
    setBusyLoanId(loanId);
    setPageError(null);
    try {
      await LoanService.deleteLoan(loanId);
      const nextLoans = loansRef.current.filter((row) => row.id !== loanId);
      setLoans(nextLoans);
      onLoansChanged?.(nextLoans);
      setConfirmDeleteLoanId((cur) => (cur === loanId ? null : cur));
      notify({
        tone: 'success',
        title: 'Catatan pinjaman dihapus',
        description: target
          ? `Catatan pinjaman “${target.item_name}” oleh ${target.borrower_name} telah dihapus.`
          : 'Catatan pinjaman telah dihapus.',
      });
    } catch (error) {
      const message = getSupabaseErrorMessage(
        error,
        'Gagal menghapus catatan pinjaman.',
      );
      setPageError(message);
      notify({
        tone: 'error',
        title: 'Gagal menghapus catatan',
        description: message,
      });
    } finally {
      setBusyLoanId((cur) => (cur === loanId ? null : cur));
    }
  };

  const filterOptions: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'borrowed', label: 'Dipinjam', count: counts.borrowed },
    { key: 'overdue', label: 'Terlambat', count: counts.overdue },
    { key: 'returned', label: 'Dikembalikan', count: counts.returned },
  ];

  return (
    <div className="space-y-6 md:space-y-7 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">
            Pinjaman
          </h1>
          <p className="text-[13px] md:text-[15px] leading-[1.55] text-on-surface-variant mt-1">
            Catat peminjam, pantau durasi pinjam berjalan, dan pastikan buku kembali tepat waktu.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewLoanModal}
          className="btn-hero-marigold inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-6 text-[14px] font-bold rounded-full shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Catat pinjaman</span>
        </button>
      </div>

      {localFallback && (
        <div className="rounded-[18px] bg-secondary-container px-4 py-3 text-xs font-medium text-on-secondary-container">
          Tabel cloud pinjaman belum terpasang. Data pinjaman sementara disimpan di perangkat ini.
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="rounded-[18px] bg-error-container px-4 py-3 text-xs font-medium text-error flex flex-wrap items-center justify-between gap-2.5"
        >
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-[38px] touch-target-y shrink-0 rounded-full bg-error px-4 text-xs font-bold text-on-primary hover:bg-error-hover"
          >
            Coba lagi
          </button>
        </div>
      )}

      {counts.overdue > 0 && (
        <div
          role="alert"
          className="rounded-[18px] bg-warning-container border-l-4 border-warning p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 surface-reveal"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-on-warning-container">
                {counts.overdue} pinjaman melewati batas pengembalian
              </p>
              <p className="text-xs text-on-warning-container/85 mt-0.5">
                Segera ingatkan peminjam atau tandai sudah dikembalikan agar stok buku kembali tersedia di rak.
              </p>
            </div>
          </div>
          {filterTab !== 'overdue' && (
            <button
              type="button"
              onClick={() => setFilterTab('overdue')}
              className="inline-flex min-h-[44px] touch-target-y shrink-0 items-center justify-center rounded-full bg-warning px-4 text-xs font-semibold text-on-primary hover:bg-warning-hover"
            >
              Lihat yang terlambat
            </button>
          )}
        </div>
      )}

      <div className="rounded-[18px] overflow-hidden shadow-[0_1px_3px_rgba(74,56,38,0.04)] grid grid-cols-3 gap-px bg-outline-variant">
        <div className="min-w-0 bg-secondary-container/40 p-3.5 sm:p-4 flex flex-col justify-between">
          <span className="text-[11px] sm:text-xs font-semibold text-on-secondary-container">Dipinjam</span>
          {loading ? (
            <Skeleton tone="strong" className="mt-1.5 h-7 sm:h-8 w-10 rounded-[10px]" />
          ) : (
            <div className="mt-1 text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums text-on-secondary-container">
              {counts.active}
            </div>
          )}
          <span className="hidden sm:block text-xs text-on-surface-body mt-1">Pinjaman aktif berjalan</span>
        </div>

        <div
          className={`min-w-0 p-3.5 sm:p-4 flex flex-col justify-between ${
            counts.overdue > 0 ? 'bg-warning-container/65' : 'bg-surface-container-lowest'
          }`}
        >
          <span
            className={`text-[11px] sm:text-xs font-semibold ${
              counts.overdue > 0 ? 'text-on-warning-container' : 'text-on-surface-variant'
            }`}
          >
            Terlambat
          </span>
          {loading ? (
            <Skeleton tone="strong" className="mt-1.5 h-7 sm:h-8 w-10 rounded-[10px]" />
          ) : (
            <div
              className={`mt-1 text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums ${
                counts.overdue > 0 ? 'text-on-warning-container' : 'text-on-surface'
              }`}
            >
              {counts.overdue}
            </div>
          )}
          <span
            className={`hidden sm:block text-xs mt-1 ${
              counts.overdue > 0 ? 'text-on-warning-container' : 'text-on-surface-subtle'
            }`}
          >
            Lewat batas pengembalian
          </span>
        </div>

        <div className="min-w-0 bg-primary-container/45 p-3.5 sm:p-4 flex flex-col justify-between">
          <span className="text-[11px] sm:text-xs font-semibold text-on-primary-container">Kembali</span>
          {loading ? (
            <Skeleton tone="strong" className="mt-1.5 h-7 sm:h-8 w-10 rounded-[10px]" />
          ) : (
            <div className="mt-1 text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums text-primary">
              {counts.returned}
            </div>
          )}
          <span className="hidden sm:block text-xs text-on-surface-body mt-1">Selesai dikembalikan</span>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {filterOptions.map((tab) => {
            const active = filterTab === tab.key;
            const activeClass =
              tab.key === 'borrowed'
                ? 'bg-secondary text-on-secondary-container'
                : tab.key === 'overdue'
                ? 'bg-warning text-on-primary'
                : tab.key === 'returned'
                ? 'bg-tertiary text-on-tertiary'
                : 'bg-primary text-on-primary';
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterTab(tab.key)}
                className={`min-h-[42px] touch-target-y px-4 rounded-full text-xs font-semibold transition-colors tabular-nums ${
                  active
                    ? activeClass
                    : 'bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.05)] text-on-surface-body hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                <span className="reserve-bold items-center" data-label={`${tab.label} (${tab.count})`}>
                  {tab.label} ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80 xl:w-96 shrink-0">
          <Search
            className="w-[18px] h-[18px] text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari peminjam atau barang..."
            aria-label="Cari catatan pinjaman"
            className={`w-full min-h-[50px] sm:min-h-[52px] pl-11 ${
              searchQuery ? 'pr-11' : 'pr-4 lg:pr-11'
            } bg-surface-container-lowest border border-outline-variant/85 shadow-[0_1px_3px_rgba(74,56,38,0.05)] rounded-full text-[14px] sm:text-[15px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/20 transition-[border-color,box-shadow]`}
          />
          {!searchQuery && (
            <kbd
              aria-hidden="true"
              className="hidden lg:inline-flex items-center justify-center h-6 min-w-[24px] px-1.5 rounded-[6px] bg-surface-container text-[11px] font-mono font-semibold text-on-surface-variant pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
            >
              /
            </kbd>
          )}
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian pinjaman"
              className="w-9 h-9 touch-target rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div
          role="status"
          aria-label="Memuat daftar pinjaman"
          className="rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
        >
          {[1, 2, 3].map((idx) => (
            <div key={`loan-row-skeleton-${idx}`} className="p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <Skeleton
                    tone="strong"
                    className="w-10 aspect-[136/223] shrink-0 rounded-[8px]"
                  />
                  <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                    <Skeleton tone="strong" className="h-4 w-3/5 max-w-[260px] rounded-full" />
                    <Skeleton className="h-3.5 w-2/5 max-w-[180px] rounded-full" />
                  </div>
                </div>
                <Skeleton className="h-6 w-20 shrink-0 rounded-[10px]" />
              </div>

              <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2.5 border-t border-outline-variant pt-3">
                {[1, 2, 3].map((col) => (
                  <div
                    key={`loan-col-${idx}-${col}`}
                    className={col === 3 ? 'col-span-2 sm:col-span-1 space-y-1.5' : 'space-y-1.5'}
                  >
                    <Skeleton className="h-3 w-16 rounded-full" />
                    <Skeleton className="h-3.5 w-24 rounded-full" />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Skeleton tone="strong" className="h-10 w-36 rounded-full" />
                <Skeleton className="h-10 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredLoans.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] px-5 py-10 text-center">
          {loans.length === 0 ? (
            <EmptyLoansIllustration className="mb-3" />
          ) : (
            <EmptySearchIllustration className="mb-3" />
          )}
          <h2 className="text-[15px] sm:text-base font-semibold text-on-surface text-balance">
            {loans.length === 0
              ? 'Belum ada catatan pinjaman'
              : 'Tidak ada pinjaman yang cocok'}
          </h2>
          <p className="text-[13px] sm:text-sm leading-[1.55] text-on-surface-subtle mt-1 max-w-md mx-auto">
            {loans.length === 0
              ? 'Mulai catat buku atau barang yang sedang dipinjam beserta nama peminjam dan batas kembalinya.'
              : 'Coba ubah filter status atau kata kunci pencarian.'}
          </p>
          {loans.length === 0 ? (
            <button
              type="button"
              onClick={openNewLoanModal}
              className="btn-hero-marigold mt-4 inline-flex items-center gap-2 min-h-[48px] px-6 text-sm font-bold rounded-full"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Catat pinjaman pertama</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFilterTab('all');
                setSearchQuery('');
              }}
              className="mt-4 inline-flex items-center justify-center min-h-[44px] px-5 text-xs font-semibold rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high"
            >
              Tampilkan semua pinjaman
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant">
          {filteredLoans.map((loan, index) => (
            <LoanRowCard
              key={loan.id}
              loan={loan}
              index={index}
              linkedBook={loan.book_id ? bookById.get(loan.book_id) : undefined}
              isBusy={busyLoanId === loan.id}
              isConfirmingDelete={confirmDeleteLoanId === loan.id}
              onMarkReturned={(id) => void handleMarkReturned(id)}
              onReopenLoan={(id) => void handleReopenLoan(id)}
              onRequestDelete={(id) => setConfirmDeleteLoanId(id)}
              onCancelDelete={() => setConfirmDeleteLoanId(null)}
              onConfirmDelete={(id) => void handleDeleteLoan(id)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <LoanFormModal
          open={showForm}
          books={books}
          activeLoanCountMap={activeLoanCountMap}
          recentBorrowers={recentBorrowers}
          pickerMode={pickerMode}
          pickerSlideTick={pickerSlideTick}
          selectedBookId={selectedBookId}
          itemTitle={itemTitle}
          borrowerName={borrowerName}
          loanDate={loanDate}
          dueDate={dueDate}
          dueDateTouched={dueDateTouched}
          notes={notes}
          formError={formError}
          submitting={submitting}
          onClose={() => setShowForm(false)}
          onSelectPickerMode={handleSelectPickerMode}
          onPickBook={handlePickBook}
          onClearSelectedBook={() => {
            setSelectedBookId('');
            setItemTitle('');
          }}
          onUseQueryAsManual={handleUseQueryAsManual}
          onChangeItemTitle={setItemTitle}
          onChangeBorrowerName={setBorrowerName}
          onChangeLoanDate={(nextLoanDate, activeDurationDays) => {
            setLoanDate(nextLoanDate);
            if (!dueDateTouched && activeDurationDays !== null) {
              setDueDate(addDaysToDateString(nextLoanDate, activeDurationDays));
            }
          }}
          onChangeDueDate={(nextDueDate, touched) => {
            setDueDate(nextDueDate);
            setDueDateTouched(touched);
          }}
          onChangeNotes={setNotes}
          onSubmit={(event) => void handleCreateLoan(event)}
        />
      )}
    </div>
  );
};
