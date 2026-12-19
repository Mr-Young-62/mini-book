import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, Pencil, Trash2, X } from 'lucide-react';
import { formatAuthorList } from '../../lib/books';
import { formatAddedAt } from '../../lib/datetime';
import { getBookStockInfo } from '../../lib/stock';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type { Book, LoanRecord, ScannedBookMetadata } from '../../types/library';
import { ActiveBookLoansStrip } from '../ActiveBookLoansStrip';
import { BookCard } from '../BookCard';
import { EditBookForm } from './EditBookForm';

interface BookDetailModalProps {
  book: Book | null;
  activeLoanCount: number;
  activeLoans: readonly LoanRecord[];
  editingBook: boolean;
  savingEdit: boolean;
  confirmingArchive: boolean;
  actionError: string | null;
  onClose: () => void;
  onSetEditing: (editing: boolean) => void;
  onSetConfirmingArchive: (confirming: boolean) => void;
  onClearError: () => void;
  onSaveEdit: (metadata: ScannedBookMetadata) => void;
  onArchiveBook: (bookId: string) => void;
  onLendBook?: (book: Book) => void;
  onNavigateToLoans?: () => void;
}

export const BookDetailModal: React.FC<BookDetailModalProps> = ({
  book,
  activeLoanCount,
  activeLoans,
  editingBook,
  savingEdit,
  confirmingArchive,
  actionError,
  onClose,
  onSetEditing,
  onSetConfirmingArchive,
  onClearError,
  onSaveEdit,
  onArchiveBook,
  onLendBook,
  onNavigateToLoans,
}) => {
  const detailDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open: Boolean(book),
    onClose,
    canClose: !savingEdit,
    dialogRef: detailDialogRef,
  });

  if (!book) return null;

  const activeBookStock = getBookStockInfo(book, activeLoanCount);

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={book.title}
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 modal-backdrop-enter"
    >
      <div
        ref={detailDialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface-container-lowest rounded-t-[22px] sm:rounded-[18px] shadow-xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden modal-sheet-enter focus:outline-none"
      >
        <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 border-b border-outline-variant bg-surface-container-lowest shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-on-primary-container">
              {editingBook ? 'Ubah data buku' : 'Detail buku'}
            </span>
            <span className="text-on-surface-variant">·</span>
            <span className="text-xs text-on-surface-variant font-mono tabular-nums">
              <span className="acronym">ISBN</span> {book.isbn_13}
            </span>
          </div>
          <button
            type="button"
            aria-label="Tutup detail buku"
            onClick={onClose}
            className="inline-flex h-10 w-10 touch-target items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-highest"
          >
            <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto">
          {actionError && (
            <div role="alert" className="rounded-[12px] bg-error-container px-3.5 py-2.5 text-xs font-medium text-error">
              {actionError}
            </div>
          )}

          {editingBook ? (
            <EditBookForm
              key={book.id}
              book={book}
              onSave={onSaveEdit}
            />
          ) : (
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 modal-follow-through">
              <div className="w-28 sm:w-36 shrink-0">
                <BookCard
                  coverUrl={book.cover_url}
                  title={book.title}
                  author={book.authors?.[0]?.name}
                  seed={book.id}
                  unavailable={activeBookStock.isOutOfStock}
                  size="lg"
                />
              </div>

              <div className="flex-1 space-y-2.5">
                <h2 className="book-title-lg text-on-surface text-balance">
                  {book.title}
                </h2>
                {book.subtitle && (
                  <p className="text-[13px] font-normal text-on-surface-subtle">
                    {book.subtitle}
                  </p>
                )}
                <p className="text-xs text-on-surface-body">
                  Oleh <span className="font-medium text-on-surface">{formatAuthorList(book.authors)}</span>
                </p>

                <div className="border-y border-outline-variant py-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-on-surface-variant">
                  <div>
                    Penerbit:{' '}
                    <span className="font-medium text-on-surface">
                      {book.publisher?.name || 'Belum dicatat'}
                    </span>
                  </div>
                  <div>
                    Tahun:{' '}
                    <span className="font-medium text-on-surface tabular-nums">
                      {book.publication_year || 'Belum dicatat'}
                    </span>
                  </div>
                  <div>
                    Halaman:{' '}
                    <span className="font-medium text-on-surface tabular-nums">
                      {book.page_count || 'Belum dicatat'}
                    </span>
                  </div>
                  <div>
                    Bahasa:{' '}
                    <span className="font-medium text-on-surface uppercase">
                      {book.language || 'ID'}
                    </span>
                  </div>
                  <div>
                    Ditambahkan:{' '}
                    <span className="font-medium text-on-surface tabular-nums">
                      {formatAddedAt(book.created_at)}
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

                <ActiveBookLoansStrip
                  loans={activeLoans}
                  onOpenLoans={
                    onNavigateToLoans
                      ? () => {
                          onClose();
                          onNavigateToLoans();
                        }
                      : undefined
                  }
                />

                {book.description && (
                  <p className="pt-1 text-xs text-on-surface-body line-clamp-4 leading-relaxed">
                    {book.description}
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
                    onSetEditing(false);
                    onClearError();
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
                  onClick={() => onSetConfirmingArchive(false)}
                  className="min-h-[46px] px-5 rounded-full bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => onArchiveBook(book.id)}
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
                  onClick={() => onSetConfirmingArchive(true)}
                  className="inline-flex min-h-[44px] touch-target-y items-center gap-1.5 rounded-full px-3 text-xs text-error hover:bg-error-container/50 hover:text-error-hover font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Arsipkan</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetEditing(true)}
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
                      onClose();
                      onLendBook(book);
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
                  onClick={onClose}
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
};
