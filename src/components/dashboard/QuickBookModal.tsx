import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, X } from 'lucide-react';
import { formatAuthorList } from '../../lib/books';
import { formatIsbn } from '../../services/isbnValidator';
import { getBookStockInfo } from '../../lib/stock';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type { Book, LoanRecord } from '../../types/library';
import { ActiveBookLoansStrip } from '../ActiveBookLoansStrip';
import { BookCard } from '../BookCard';
import { StockBadge } from '../StockBadge';

interface QuickBookModalProps {
  book: Book | null;
  activeLoanCount: number;
  activeLoans: readonly LoanRecord[];
  onClose: () => void;
  onLendBook?: (book: Book) => void;
  onOpenBookshelf: () => void;
  onOpenLoans: () => void;
}

export const QuickBookModal: React.FC<QuickBookModalProps> = ({
  book,
  activeLoanCount,
  activeLoans,
  onClose,
  onLendBook,
  onOpenBookshelf,
  onOpenLoans,
}) => {
  const previewDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open: Boolean(book),
    onClose,
    dialogRef: previewDialogRef,
  });

  if (!book) return null;

  const stock = getBookStockInfo(book, activeLoanCount);

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={book.title}
      onClick={onClose}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4 modal-backdrop-enter"
    >
      <div
        ref={previewDialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-[22px] bg-surface-container-lowest p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:rounded-[18px] sm:p-5 sm:pb-5 shadow-xl modal-sheet-enter focus:outline-none"
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-[13px] font-medium text-on-surface-variant tabular-nums">
            <span className="acronym">ISBN</span> {formatIsbn(book.isbn_13)}
          </span>
          <button
            type="button"
            aria-label="Tutup ringkasan buku"
            onClick={onClose}
            className="inline-flex h-10 w-10 touch-target items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-highest"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="flex gap-4 modal-follow-through">
          <div className="w-24 shrink-0">
            <BookCard
              coverUrl={book.cover_url}
              title={book.title}
              author={book.authors?.[0]?.name}
              seed={book.id}
              unavailable={stock.isOutOfStock}
              size="sm"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="book-title-lg text-on-surface text-balance">
              {book.title}
            </h3>
            {book.subtitle && (
              <p className="text-[13px] font-normal text-on-surface-subtle">{book.subtitle}</p>
            )}
            <p className="text-[15px] leading-[1.5] text-on-surface-body">
              {formatAuthorList(book.authors)}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[13px] font-normal text-on-surface-variant">
              <span>{book.publisher?.name || 'Penerbit tidak tercatat'}</span>
              {book.publication_year && <span className="tabular-nums">{book.publication_year}</span>}
              {book.page_count && <span className="tabular-nums">{book.page_count} hlm</span>}
              <StockBadge stock={stock} />
            </div>
          </div>
        </div>

        {activeLoans.length > 0 && (
          <div className="mt-3.5">
            <ActiveBookLoansStrip
              loans={activeLoans}
              onOpenLoans={() => {
                onClose();
                onOpenLoans();
              }}
            />
          </div>
        )}

        {book.description && (
          <p className="mt-4 line-clamp-4 text-[15px] leading-[1.5] text-on-surface-body">
            {book.description}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full sm:w-auto rounded-full bg-surface-container px-5 text-sm font-semibold text-on-surface hover:bg-surface-container-highest"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={stock.isOutOfStock}
            onClick={() => {
              onClose();
              if (onLendBook) {
                onLendBook(book);
              } else {
                onOpenLoans();
              }
            }}
            className={`inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold ${
              stock.isOutOfStock
                ? 'bg-surface-container-high text-on-surface-variant opacity-[0.38] cursor-not-allowed'
                : 'bg-primary-container text-on-primary-container hover:bg-primary-container-hover'
            }`}
          >
            <CalendarClock className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{stock.isOutOfStock ? 'Stok habis' : 'Pinjamkan'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBookshelf();
            }}
            className="btn-primary-tactile min-h-[48px] w-full sm:w-auto rounded-full px-6 text-sm font-semibold"
          >
            Buka di Rak Buku
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
