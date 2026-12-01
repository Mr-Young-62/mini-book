import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  addDaysToDateString,
  formatShortDateId,
  getLoanDuration,
  getLoanStatus,
  loanStatusLabel,
  toLocalDateString,
} from '../lib/loans';
import { getActiveLoanCountByBook, getBookStockInfo } from '../lib/stock';
import { getSupabaseErrorMessage } from '../lib/errorMessage';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useSearchShortcut } from '../hooks/useSearchShortcut';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { Book, LoanRecord, LoanStatus } from '../types/library';
import { BookCard } from '../components/BookCard';
import { DatePicker } from '../components/DatePicker';
import { Skeleton } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import {
  EmptyLoansIllustration,
  EmptySearchIllustration,
} from '../components/LibraryIllustrations';

type FilterTab = 'all' | LoanStatus;
type PickerMode = 'catalog' | 'manual';

const QUICK_DURATIONS = [3, 7, 14] as const;
const PICKER_PREVIEW_LIMIT = 4;

interface LoansPageProps {
  initialBook?: Book | null;
  onClearInitialBook?: () => void;
  initialFilterTab?: FilterTab;
  onClearInitialFilter?: () => void;
  onLoansChanged?: (loans: LoanRecord[]) => void;
}

const formatBookAuthors = (book: Book): string => {
  const clean = (book.authors ?? [])
    .map((author) => author.name.trim())
    .filter((name) => {
      const lower = name.toLowerCase();
      return Boolean(name) && lower !== 'unknown author' && lower !== 'unknown';
    });
  return clean.length > 0 ? clean.join(', ') : 'Penulis belum dicatat';
};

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
  const [bookPickerQuery, setBookPickerQuery] = useState('');
  const [showAllPickerBooks, setShowAllPickerBooks] = useState(false);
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

  const loadData = async () => {
    setLoading(true);
    setPageError(null);
    try {
      const [loanResult, bookRows] = await Promise.all([
        LoanService.getLoans(),
        LibraryService.getAllBooks(),
      ]);
      setLoans(loanResult.loans);
      onLoansChanged?.(loanResult.loans);
      setLocalFallback(loanResult.localFallback);
      setBooks(bookRows);
    } catch (error) {
      setPageError(
        getSupabaseErrorMessage(error, 'Gagal memuat data pinjaman.'),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
    setBookPickerQuery('');
    setShowAllPickerBooks(false);
    setBorrowerName('');
    setLoanDate(today);
    setDueDate(addDaysToDateString(today, 7));
    setDueDateTouched(false);
    setNotes('');
    setFormError(null);
    setShowForm(true);
    onClearInitialBook?.();
  }, [initialBook, onClearInitialBook]);

  const loanDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open: showForm,
    onClose: () => setShowForm(false),
    dialogRef: loanDialogRef,
  });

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

  const matchingCatalogBooks = useMemo(() => {
    const query = bookPickerQuery.trim().toLowerCase();
    if (!query) return books;
    return books.filter((book) => {
      const authorText = formatBookAuthors(book).toLowerCase();
      return (
        book.title.toLowerCase().includes(query) ||
        authorText.includes(query) ||
        book.isbn_13.toLowerCase().includes(query) ||
        (book.isbn_10 ?? '').toLowerCase().includes(query)
      );
    });
  }, [books, bookPickerQuery]);

  const visiblePickerBooks = useMemo(
    () =>
      showAllPickerBooks
        ? matchingCatalogBooks
        : matchingCatalogBooks.slice(0, PICKER_PREVIEW_LIMIT),
    [matchingCatalogBooks, showAllPickerBooks],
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
    setBookPickerQuery('');
    setShowAllPickerBooks(false);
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

  const handleUseQueryAsManual = () => {
    setPickerMode('manual');
    setSelectedBookId('');
    setItemTitle(bookPickerQuery.trim());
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

  const activeDurationDays = useMemo(() => {
    for (const days of QUICK_DURATIONS) {
      if (addDaysToDateString(loanDate, days) === dueDate) return days;
    }
    return null;
  }, [loanDate, dueDate]);

  const filterOptions: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'borrowed', label: 'Dipinjam', count: counts.borrowed },
    { key: 'overdue', label: 'Terlambat', count: counts.overdue },
    { key: 'returned', label: 'Dikembalikan', count: counts.returned },
  ];

  const renderStatusBadge = (status: LoanStatus) => {
    if (status === 'returned') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary-container px-2.5 py-1 text-xs font-semibold text-on-primary-container">
          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{loanStatusLabel[status]}</span>
        </span>
      );
    }
    if (status === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-warning-container px-2.5 py-1 text-xs font-semibold text-on-warning-container">
          <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{loanStatusLabel[status]}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-secondary-container px-2.5 py-1 text-xs font-semibold text-on-secondary-container">
        <Clock3 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span>{loanStatusLabel[status]}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6 md:space-y-7 pb-8">
      {/* Page header */}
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
        <div role="alert" className="rounded-[18px] bg-error-container px-4 py-3 text-xs font-medium text-error">
          {pageError}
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

      {/* Summary strip as iOS grouped surface */}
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

      {/* Filter pill chips + search */}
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

      {/* Loans list */}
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
          {loans.length === 0 && (
            <button
              type="button"
              onClick={openNewLoanModal}
              className="btn-hero-marigold mt-4 inline-flex items-center gap-2 min-h-[48px] px-6 text-sm font-bold rounded-full"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Catat pinjaman pertama</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant">
          {filteredLoans.map((loan, index) => {
            const linkedBook = loan.book_id ? bookById.get(loan.book_id) : undefined;
            const isOverdue = loan.status === 'overdue';
            return (
              <div
                key={loan.id}
                style={{ '--stagger-index': index } as React.CSSProperties}
                className={`stagger-row relative p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors ${
                  isOverdue
                    ? 'bg-warning-container/25 hover:bg-warning-container/40'
                    : 'hover:bg-surface-container-low'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {linkedBook && (
                        <div className="w-10 shrink-0">
                          <BookCard
                            coverUrl={linkedBook.cover_url}
                            title={linkedBook.title}
                            author={linkedBook.authors?.[0]?.name}
                            seed={linkedBook.id}
                            size="xs"
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="book-title text-on-surface">
                          {loan.item_name}
                        </h3>
                        <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-normal text-on-surface-variant">
                          <User className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Peminjam: {loan.borrower_name}</span>
                        </p>
                      </div>
                    </div>
                    {renderStatusBadge(loan.status)}
                  </div>

                  {/* Hairline-separated date & duration strip */}
                  <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2.5 border-t border-outline-variant pt-3">
                    <div>
                      <span className="block text-xs font-normal text-on-surface-variant">
                        Dipinjam
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-on-surface tabular-nums">
                        {formatShortDateId(loan.borrowed_at)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs font-normal text-on-surface-variant">
                        Batas kembali
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-on-surface tabular-nums">
                        {formatShortDateId(loan.due_date)}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="block text-xs font-normal text-on-surface-variant">
                        Durasi
                      </span>
                      <span
                        className={`mt-0.5 block text-xs font-medium tabular-nums ${
                          isOverdue
                            ? 'text-on-warning-container'
                            : loan.status === 'returned'
                            ? 'text-on-primary-container'
                            : 'text-on-surface'
                        }`}
                      >
                        {loan.duration.durationLabel} · {loan.duration.deadlineLabel}
                      </span>
                    </div>
                  </div>

                  {loan.notes && (
                    <p className="mt-2.5 text-xs text-on-surface-subtle leading-relaxed">
                      Catatan: {loan.notes}
                    </p>
                  )}
                </div>

                {/* Actions */}
                {(() => {
                  const isBusy = busyLoanId === loan.id;
                  const isConfirmingDelete = confirmDeleteLoanId === loan.id;

                  if (isConfirmingDelete) {
                    return (
                      <div
                        role="alert"
                        className="rounded-[14px] bg-error-container/55 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                      >
                        <span className="text-xs font-semibold text-error">
                          Hapus catatan pinjaman ini?
                        </span>
                        <div className="flex items-center gap-2 ml-auto">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteLoanId(null)}
                            className="min-h-[40px] touch-target-y px-4 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteLoan(loan.id)}
                            className="min-h-[40px] touch-target-y px-4 rounded-full bg-error text-on-error text-xs font-semibold hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
                          >
                            {isBusy ? 'Menghapus...' : 'Ya, hapus'}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="flex items-center justify-between gap-2">
                      {loan.status === 'returned' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReopenLoan(loan.id)}
                          className="inline-flex items-center gap-1.5 min-h-[46px] touch-target-y px-4 rounded-full bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>{isBusy ? 'Memproses...' : 'Tandai dipinjam lagi'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleMarkReturned(loan.id)}
                          className="btn-primary-tactile inline-flex items-center gap-1.5 min-h-[46px] px-5 rounded-full text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                          <span>{isBusy ? 'Memproses...' : 'Tandai dikembalikan'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteLoanId(loan.id)}
                        aria-label={`Hapus catatan pinjaman ${loan.item_name}`}
                        className="inline-flex items-center justify-center w-11 h-11 touch-target rounded-full bg-error-container/70 text-error hover:bg-error-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* New Loan Modal */}
      {showForm && (() => {
        const modal = (
          <div
            className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-on-surface/50 p-0 sm:p-4 modal-backdrop-enter"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-loan-title"
            onClick={() => setShowForm(false)}
          >
            <div
              ref={loanDialogRef}
              tabIndex={-1}
              className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-[22px] sm:rounded-[18px] bg-surface-container-lowest p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:p-6 sm:pb-6 space-y-4 shadow-xl modal-sheet-enter focus:outline-none"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="new-loan-title"
                  className="text-lg font-semibold text-on-surface text-balance"
                >
                  Catat pinjaman baru
                </h2>
                <p className="text-xs text-on-surface-subtle mt-0.5">
                  Pilih buku lewat pratinjau sampul atau catat barang manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Tutup form pinjaman"
                className="w-10 h-10 touch-target rounded-full bg-surface-container text-on-surface hover:bg-surface-container-highest flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateLoan} className="space-y-3.5 modal-follow-through">
              {/* Pill Segmented Control */}
              <div className="relative grid grid-cols-2 gap-1 rounded-full bg-surface-container-highest p-1 min-h-[48px]">
                <span
                  aria-hidden="true"
                  className="segmented-pill-indicator"
                  style={
                    {
                      '--seg-count': 2,
                      '--seg-index': pickerMode === 'catalog' ? 0 : 1,
                    } as React.CSSProperties
                  }
                >
                  <span
                    key={pickerSlideTick}
                    className={pickerSlideTick > 0 ? 'segmented-pill-fill is-stretching' : 'segmented-pill-fill'}
                  />
                </span>
                <button
                  type="button"
                  aria-pressed={pickerMode === 'catalog'}
                  onClick={() => handleSelectPickerMode('catalog')}
                  className={`relative z-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] touch-target-y rounded-full px-2 sm:px-3 text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    pickerMode === 'catalog'
                      ? 'text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span className="reserve-bold items-center" data-label={`Pilih dari Rak (${books.length})`}>
                    Pilih dari Rak ({books.length})
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={pickerMode === 'manual'}
                  onClick={() => handleSelectPickerMode('manual')}
                  className={`relative z-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] touch-target-y rounded-full px-2 sm:px-3 text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    pickerMode === 'manual'
                      ? 'text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Package className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span className="reserve-bold items-center" data-label="Barang Manual">
                    Barang Manual
                  </span>
                </button>
              </div>

              {pickerMode === 'catalog' ? (
                <div className="space-y-3">
                  {books.length === 0 ? (
                    <div className="rounded-[12px] bg-surface-container p-4 text-center space-y-2.5">
                      <p className="text-xs text-on-surface-variant">
                        Rak buku masih kosong. Kamu tetap bisa mencatat pinjaman secara manual.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectPickerMode('manual')}
                        className="btn-primary-tactile min-h-[44px] px-5 rounded-full text-xs font-semibold"
                      >
                        Isi nama barang manual
                      </button>
                    </div>
                  ) : selectedBook ? (
                    /* Selected book summary card (progressive disclosure: hides redundant picker until "Ganti" is clicked) */
                    <div className="rounded-[16px] bg-surface-container-low border border-outline-variant/90 shadow-[0_2px_8px_rgba(74,56,38,0.06)] p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 shrink-0">
                          <BookCard
                            coverUrl={selectedBook.cover_url}
                            title={selectedBook.title}
                            author={selectedBook.authors?.[0]?.name}
                            seed={selectedBook.id}
                            size="xs"
                          />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary-container/85 px-2 py-0.5 text-[10.5px] font-semibold text-on-primary-container">
                            <Check className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                            <span>Dipilih</span>
                          </span>
                          <p className="font-book text-[13.5px] font-semibold text-on-surface truncate">
                            {selectedBook.title}
                          </p>
                          <p className="text-xs text-on-surface-variant truncate tabular-nums">
                            {formatBookAuthors(selectedBook)} ·{' '}
                            {(() => {
                              const stock = getBookStockInfo(
                                selectedBook,
                                activeLoanCountMap.get(selectedBook.id) ?? 0,
                              );
                              return stock.isOutOfStock
                                ? `Stok habis (0/${stock.total})`
                                : `Tersedia ${stock.available}/${stock.total}`;
                            })()}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBookId('');
                          setItemTitle('');
                        }}
                        className="shrink-0 min-h-[40px] touch-target px-4 rounded-full bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                      >
                        Ganti
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Live book search */}
                      <div className="relative">
                        <Search
                          className="w-[18px] h-[18px] text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={bookPickerQuery}
                          onChange={(e) => {
                            setBookPickerQuery(e.target.value);
                            setShowAllPickerBooks(false);
                          }}
                          placeholder="Cari judul, penulis, atau ISBN..."
                          aria-label="Cari buku di rak"
                          className={`w-full min-h-[48px] pl-11 ${
                            bookPickerQuery ? 'pr-11' : 'pr-4'
                          } bg-surface-container border border-transparent rounded-full text-sm text-on-surface placeholder:text-on-surface-variant focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 transition-colors`}
                        />
                        {bookPickerQuery && (
                          <button
                            type="button"
                            onClick={() => setBookPickerQuery('')}
                            aria-label="Hapus kata kunci buku"
                            className="w-8 h-8 touch-target rounded-full bg-surface-container-lowest text-on-surface-variant hover:text-on-surface flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {/* Slide count header + Show All toggle */}
                      <div className="flex items-center justify-between gap-2 px-0.5">
                        <span className="text-xs font-medium text-on-surface-variant">
                          {matchingCatalogBooks.length === 0
                            ? 'Tidak ada buku yang cocok'
                            : showAllPickerBooks || matchingCatalogBooks.length <= PICKER_PREVIEW_LIMIT
                            ? `${matchingCatalogBooks.length} buku tersedia`
                            : `Menampilkan ${PICKER_PREVIEW_LIMIT} dari ${matchingCatalogBooks.length} buku`}
                        </span>

                        {matchingCatalogBooks.length > PICKER_PREVIEW_LIMIT && (
                          <button
                            type="button"
                            onClick={() =>
                              setShowAllPickerBooks((prev) => !prev)
                            }
                            className="min-h-[36px] text-xs font-semibold text-on-surface px-3.5 py-1.5 touch-target-y rounded-full bg-surface-container hover:bg-surface-container-high transition-colors"
                          >
                            {showAllPickerBooks
                              ? 'Ringkas daftar'
                              : `Lihat semua (${matchingCatalogBooks.length})`}
                          </button>
                        )}
                      </div>

                      {/* Empty search fallback or book cards */}
                      {matchingCatalogBooks.length === 0 ? (
                        <div className="rounded-[12px] bg-surface-container p-4 text-center space-y-2.5">
                          <p className="text-xs text-on-surface-variant">
                            Buku “{bookPickerQuery.trim()}” tidak ditemukan di rak.
                          </p>
                          <button
                            type="button"
                            onClick={handleUseQueryAsManual}
                            className="btn-primary-tactile min-h-[44px] px-5 rounded-full text-xs font-semibold"
                          >
                            Gunakan sebagai barang manual
                          </button>
                        </div>
                      ) : showAllPickerBooks ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[268px] overflow-y-auto p-1 -m-1 category-menu-scroll">
                          {visiblePickerBooks.map((book) => {
                            const isSelected = book.id === selectedBookId;
                            const stock = getBookStockInfo(
                              book,
                              activeLoanCountMap.get(book.id) ?? 0,
                            );
                            return (
                              <button
                                key={book.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handlePickBook(book)}
                                className={`group relative rounded-[14px] p-2.5 text-left transition-colors ${
                                  isSelected
                                    ? 'bg-primary-container/25 border-2 border-primary'
                                    : 'bg-surface-container-low border border-outline-variant/75 hover:bg-surface-container hover:border-secondary/50'
                                }`}
                              >
                                <div className="relative">
                                  <BookCard
                                    coverUrl={book.cover_url}
                                    title={book.title}
                                    author={book.authors?.[0]?.name}
                                    seed={book.id}
                                    unavailable={stock.isOutOfStock}
                                    size="sm"
                                  />
                                  {isSelected && (
                                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center">
                                      <Check className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2">
                                  <div className="book-title book-title--reserve text-on-surface">
                                    {book.title}
                                  </div>
                                  <div className="book-author mt-0.5 truncate">
                                    {formatBookAuthors(book)}
                                  </div>
                                  <div className="mt-1">
                                    <span
                                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                        stock.isOutOfStock
                                          ? 'bg-surface-container-high text-on-surface-variant'
                                          : stock.borrowed > 0
                                          ? 'bg-secondary-container text-on-secondary-container'
                                          : 'bg-primary-container/85 text-on-primary-container'
                                      }`}
                                    >
                                      {stock.isOutOfStock
                                        ? `Habis · 0/${stock.total}`
                                        : stock.borrowed > 0
                                        ? `Sisa ${stock.available}/${stock.total}`
                                        : `Tersedia ${stock.available}/${stock.total}`}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex gap-2.5 overflow-x-auto sm:grid sm:grid-cols-4 sm:overflow-visible p-1 -m-1 pb-2 snap-x snap-mandatory no-scrollbar">
                          {visiblePickerBooks.map((book) => {
                            const isSelected = book.id === selectedBookId;
                            const stock = getBookStockInfo(
                              book,
                              activeLoanCountMap.get(book.id) ?? 0,
                            );
                            return (
                              <button
                                key={book.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handlePickBook(book)}
                                className={`group relative w-[128px] shrink-0 sm:w-auto sm:min-w-0 snap-start rounded-[14px] p-2.5 text-left transition-colors ${
                                  isSelected
                                    ? 'bg-primary-container/25 border-2 border-primary'
                                    : 'bg-surface-container-low border border-outline-variant/75 hover:bg-surface-container hover:border-secondary/50'
                                }`}
                              >
                                <div className="relative">
                                  <BookCard
                                    coverUrl={book.cover_url}
                                    title={book.title}
                                    author={book.authors?.[0]?.name}
                                    seed={book.id}
                                    unavailable={stock.isOutOfStock}
                                    size="sm"
                                  />
                                  {isSelected && (
                                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center">
                                      <Check className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2">
                                  <div className="book-title book-title--reserve text-on-surface">
                                    {book.title}
                                  </div>
                                  <div className="book-author mt-0.5 truncate">
                                    {formatBookAuthors(book)}
                                  </div>
                                  <div className="mt-1">
                                    <span
                                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                        stock.isOutOfStock
                                          ? 'bg-surface-container-high text-on-surface-variant'
                                          : stock.borrowed > 0
                                          ? 'bg-secondary-container text-on-secondary-container'
                                          : 'bg-primary-container/85 text-on-primary-container'
                                      }`}
                                    >
                                      {stock.isOutOfStock
                                        ? `Habis · 0/${stock.total}`
                                        : stock.borrowed > 0
                                        ? `Sisa ${stock.available}/${stock.total}`
                                        : `Tersedia ${stock.available}/${stock.total}`}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="loan-item-title"
                    className="block text-xs font-medium text-on-surface-variant mb-1.5"
                  >
                    Nama barang / judul buku
                  </label>
                  <div className="relative">
                    <Package
                      className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                      <input
                        id="loan-item-title"
                        type="text"
                        value={itemTitle}
                        onChange={(e) => setItemTitle(e.target.value)}
                        placeholder="Contoh: Proyektor atau Buku Paket"
                        className="w-full min-h-[48px] pl-10 pr-4 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-sm text-on-surface placeholder:text-on-surface-variant"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="loan-borrower-name"
                    className="block text-xs font-medium text-on-surface-variant mb-1.5"
                  >
                    Nama peminjam
                  </label>
                  <input
                    id="loan-borrower-name"
                    type="text"
                    list="loan-recent-borrowers"
                    data-dialog-initial-focus={selectedBook ? '' : undefined}
                    value={borrowerName}
                    onChange={(e) => setBorrowerName(e.target.value)}
                    placeholder="Nama lengkap peminjam"
                    className="w-full min-h-[48px] px-4 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-sm text-on-surface placeholder:text-on-surface-variant"
                  />
                  {recentBorrowers.length > 0 && (
                    <>
                      <datalist id="loan-recent-borrowers">
                        {recentBorrowers.map((name) => (
                          <option key={name} value={name} />
                        ))}
                      </datalist>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-on-surface-subtle mr-0.5">
                          Peminjam terakhir:
                        </span>
                        {recentBorrowers.slice(0, 4).map((name) => {
                          const isSame =
                            borrowerName.trim().toLowerCase() === name.toLowerCase();
                          return (
                            <button
                              key={name}
                              type="button"
                              onClick={() => setBorrowerName(name)}
                              className={`min-h-[34px] touch-target-y rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                                isSame
                                  ? 'bg-primary-container text-on-primary-container font-semibold'
                                  : 'bg-surface-container text-on-surface-body hover:bg-surface-container-high hover:text-on-surface'
                              }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="loan-date"
                        className="block text-xs font-medium text-on-surface-variant mb-1.5"
                      >
                        Tanggal peminjaman
                      </label>
                      <DatePicker
                        id="loan-date"
                        value={loanDate}
                        onChange={(nextLoanDate) => {
                          setLoanDate(nextLoanDate);
                          if (!dueDateTouched && activeDurationDays !== null) {
                            setDueDate(
                              addDaysToDateString(nextLoanDate, activeDurationDays),
                            );
                          }
                        }}
                        ariaLabel="Pilih tanggal peminjaman"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="loan-due-date"
                        className="block text-xs font-medium text-on-surface-variant mb-1.5"
                      >
                        Tanggal pengembalian
                      </label>
                      <DatePicker
                        id="loan-due-date"
                        value={dueDate}
                        minDate={loanDate || undefined}
                        onChange={(nextDueDate) => {
                          setDueDate(nextDueDate);
                          setDueDateTouched(true);
                        }}
                        ariaLabel="Pilih tanggal pengembalian"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Durasi cepat:
                    </span>
                    {QUICK_DURATIONS.map((days) => {
                      const selected = !dueDateTouched && activeDurationDays === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setDueDate(addDaysToDateString(loanDate, days));
                            setDueDateTouched(false);
                          }}
                          className={`min-h-[38px] touch-target-y px-4 rounded-full text-xs font-semibold transition-colors ${
                            selected
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container text-on-surface hover:bg-surface-container-highest'
                          }`}
                        >
                          <span className="reserve-bold items-center" data-label={`+${days} hari`}>
                            +{days} hari
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="loan-notes"
                    className="block text-xs font-medium text-on-surface-variant mb-1.5"
                  >
                    Catatan (opsional)
                  </label>
                  <input
                    id="loan-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Kondisi barang atau catatan lain"
                    className="w-full min-h-[48px] px-4 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-sm text-on-surface placeholder:text-on-surface-variant"
                  />
                </div>

                {formError && (
                  <div role="alert" className="rounded-[12px] bg-error-container px-4 py-3 text-xs font-medium text-error">
                    {formError}
                  </div>
                )}

                <div className="pt-3 border-t border-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="min-h-[48px] w-full sm:w-auto px-5 rounded-full bg-surface-container text-sm font-semibold text-on-surface hover:bg-surface-container-highest"
                  >
                    Batal
                  </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary-tactile min-h-[48px] w-full sm:w-auto px-6 rounded-full text-sm font-semibold disabled:opacity-[0.38]"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan pinjaman'}
                </button>
              </div>
            </form>
          </div>
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
      })()}
    </div>
  );
};
