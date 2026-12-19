import React from 'react';
import { Check } from 'lucide-react';
import { formatAuthorList } from '../../lib/books';
import { getBookStockInfo } from '../../lib/stock';
import type { Book } from '../../types/library';
import { BookCard } from '../BookCard';
import { StockBadge } from '../StockBadge';

interface LoanPickerBookCardProps {
  book: Book;
  selected: boolean;
  activeLoanCount: number;
  variant: 'grid' | 'carousel';
  onPick: (book: Book) => void;
}

export const LoanPickerBookCard: React.FC<LoanPickerBookCardProps> = ({
  book,
  selected,
  activeLoanCount,
  variant,
  onPick,
}) => {
  const stock = getBookStockInfo(book, activeLoanCount);
  const sizeClass =
    variant === 'carousel'
      ? 'w-[128px] shrink-0 sm:w-auto sm:min-w-0 snap-start'
      : '';

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onPick(book)}
      className={`group relative ${sizeClass} rounded-[14px] p-2.5 text-left transition-colors ${
        selected
          ? 'bg-primary-container/25 border-2 border-primary'
          : 'bg-surface-container-low border border-outline-variant/75 hover:bg-surface-container hover:border-secondary/50'
      }`.trim()}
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
        {selected && (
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
          {formatAuthorList(book.authors)}
        </div>
        <div className="mt-1">
          <StockBadge stock={stock} compact />
        </div>
      </div>
    </button>
  );
};
