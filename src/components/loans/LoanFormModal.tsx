import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Check, Package, Search, X } from 'lucide-react';
import { formatAuthorList } from '../../lib/books';
import { addDaysToDateString } from '../../lib/loans';
import { getBookStockInfo } from '../../lib/stock';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type { Book } from '../../types/library';
import { BookCard } from '../BookCard';
import { DatePicker } from '../DatePicker';
import { LoanPickerBookCard } from './LoanPickerBookCard';

export type PickerMode = 'catalog' | 'manual';

const QUICK_DURATIONS = [3, 7, 14] as const;
const PICKER_PREVIEW_LIMIT = 4;

interface LoanFormModalProps {
  open: boolean;
  books: readonly Book[];
  activeLoanCountMap: ReadonlyMap<string, number>;
  recentBorrowers: readonly string[];
  pickerMode: PickerMode;
  pickerSlideTick: number;
  selectedBookId: string;
  itemTitle: string;
  borrowerName: string;
  loanDate: string;
  dueDate: string;
  dueDateTouched: boolean;
  notes: string;
  formError: string | null;
  submitting: boolean;
  onClose: () => void;
  onSelectPickerMode: (mode: PickerMode) => void;
  onPickBook: (book: Book) => void;
  onClearSelectedBook: () => void;
  onUseQueryAsManual: (query: string) => void;
  onChangeItemTitle: (value: string) => void;
  onChangeBorrowerName: (value: string) => void;
  onChangeLoanDate: (value: string, activeDurationDays: number | null) => void;
  onChangeDueDate: (value: string, touched: boolean) => void;
  onChangeNotes: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}

export const LoanFormModal: React.FC<LoanFormModalProps> = ({
  open,
  books,
  activeLoanCountMap,
  recentBorrowers,
  pickerMode,
  pickerSlideTick,
  selectedBookId,
  itemTitle,
  borrowerName,
  loanDate,
  dueDate,
  dueDateTouched,
  notes,
  formError,
  submitting,
  onClose,
  onSelectPickerMode,
  onPickBook,
  onClearSelectedBook,
  onUseQueryAsManual,
  onChangeItemTitle,
  onChangeBorrowerName,
  onChangeLoanDate,
  onChangeDueDate,
  onChangeNotes,
  onSubmit,
}) => {
  const [bookPickerQuery, setBookPickerQuery] = useState('');
  const [showAllPickerBooks, setShowAllPickerBooks] = useState(false);
  const loanDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open,
    onClose,
    canClose: !submitting,
    dialogRef: loanDialogRef,
  });

  const matchingCatalogBooks = useMemo(() => {
    const query = bookPickerQuery.trim().toLowerCase();
    if (!query) return books;
    return books.filter((book) => {
      const authorText = formatAuthorList(book.authors).toLowerCase();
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

  const activeDurationDays = useMemo(() => {
    for (const days of QUICK_DURATIONS) {
      if (addDaysToDateString(loanDate, days) === dueDate) return days;
    }
    return null;
  }, [loanDate, dueDate]);

  if (!open) return null;

  const modal = (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-on-surface/50 p-0 sm:p-4 modal-backdrop-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-loan-title"
      onClick={onClose}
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
            onClick={onClose}
            aria-label="Tutup form pinjaman"
            className="w-10 h-10 touch-target rounded-full bg-surface-container text-on-surface hover:bg-surface-container-highest flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 modal-follow-through">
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
              onClick={() => onSelectPickerMode('catalog')}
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
              onClick={() => onSelectPickerMode('manual')}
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
                    onClick={() => onSelectPickerMode('manual')}
                    className="btn-primary-tactile min-h-[44px] px-5 rounded-full text-xs font-semibold"
                  >
                    Isi nama barang manual
                  </button>
                </div>
              ) : selectedBook ? (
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
                        {formatAuthorList(selectedBook.authors)} ·{' '}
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
                    onClick={onClearSelectedBook}
                    className="shrink-0 min-h-[40px] touch-target px-4 rounded-full bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                  >
                    Ganti
                  </button>
                </div>
              ) : (
                <>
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
                        onClick={() => setShowAllPickerBooks((prev) => !prev)}
                        className="min-h-[36px] text-xs font-semibold text-on-surface px-3.5 py-1.5 touch-target-y rounded-full bg-surface-container hover:bg-surface-container-high transition-colors"
                      >
                        {showAllPickerBooks
                          ? 'Ringkas daftar'
                          : `Lihat semua (${matchingCatalogBooks.length})`}
                      </button>
                    )}
                  </div>

                  {matchingCatalogBooks.length === 0 ? (
                    <div className="rounded-[12px] bg-surface-container p-4 text-center space-y-2.5">
                      <p className="text-xs text-on-surface-variant">
                        Buku “{bookPickerQuery.trim()}” tidak ditemukan di rak.
                      </p>
                      <button
                        type="button"
                        onClick={() => onUseQueryAsManual(bookPickerQuery.trim())}
                        className="btn-primary-tactile min-h-[44px] px-5 rounded-full text-xs font-semibold"
                      >
                        Gunakan sebagai barang manual
                      </button>
                    </div>
                  ) : showAllPickerBooks ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[268px] overflow-y-auto p-1 -m-1 category-menu-scroll">
                      {visiblePickerBooks.map((book) => (
                        <LoanPickerBookCard
                          key={book.id}
                          book={book}
                          selected={book.id === selectedBookId}
                          activeLoanCount={activeLoanCountMap.get(book.id) ?? 0}
                          variant="grid"
                          onPick={onPickBook}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex gap-2.5 overflow-x-auto sm:grid sm:grid-cols-4 sm:overflow-visible p-1 -m-1 pb-2 snap-x snap-mandatory no-scrollbar">
                      {visiblePickerBooks.map((book) => (
                        <LoanPickerBookCard
                          key={book.id}
                          book={book}
                          selected={book.id === selectedBookId}
                          activeLoanCount={activeLoanCountMap.get(book.id) ?? 0}
                          variant="carousel"
                          onPick={onPickBook}
                        />
                      ))}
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
                  onChange={(e) => onChangeItemTitle(e.target.value)}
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
              onChange={(e) => onChangeBorrowerName(e.target.value)}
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
                        onClick={() => onChangeBorrowerName(name)}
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
                  onChange={(nextLoanDate) =>
                    onChangeLoanDate(nextLoanDate, activeDurationDays)
                  }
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
                  onChange={(nextDueDate) => onChangeDueDate(nextDueDate, true)}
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
                    onClick={() =>
                      onChangeDueDate(addDaysToDateString(loanDate, days), false)
                    }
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
              onChange={(e) => onChangeNotes(e.target.value)}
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
              onClick={onClose}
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
};
