import React from 'react';
import type { Book } from '../types/library';
import type { BookStockInfo } from '../lib/stock';
import { BookCard } from './BookCard';

import readingCandlesUrl from '../assets/reading-candles.svg';
import topLeftUrl from '../assets/bookshelf/top-left.svg';
import topCenterUrl from '../assets/bookshelf/top-center.svg';
import topRightUrl from '../assets/bookshelf/top-right.svg';
import middleLeftBayUrl from '../assets/bookshelf/middle-left-bay.svg';
import middleCenterBayUrl from '../assets/bookshelf/middle-center-bay.svg';
import middleRightBayUrl from '../assets/bookshelf/middle-right-bay.svg';
import middleLeftPlankUrl from '../assets/bookshelf/middle-left-plank.svg';
import middleCenterPlankUrl from '../assets/bookshelf/middle-center-plank.svg';
import middleRightPlankUrl from '../assets/bookshelf/middle-right-plank.svg';
import bottomLeftUrl from '../assets/bookshelf/bottom-left.svg';
import bottomCenterUrl from '../assets/bookshelf/bottom-center.svg';
import bottomRightUrl from '../assets/bookshelf/bottom-right.svg';

interface WoodenBookshelfProps {
  rows: Book[][];
  booksPerRow: number;
  getBookMeta: (book: Book) => {
    authorLabel: string;
    stock: BookStockInfo;
  };
  renderStockBadge: (stock: BookStockInfo) => React.ReactNode;
  onSelectBook: (book: Book) => void;
}

const WoodenBookshelfComponent: React.FC<WoodenBookshelfProps> = ({
  rows,
  booksPerRow,
  getBookMeta,
  renderStockBadge,
  onSelectBook,
}) => {
  return (
    <div className="wooden-bookshelf -mx-3 sm:mx-0 select-none">
      {/* Top 3-slice cornice */}
      <div
        aria-hidden="true"
        className="wooden-shelf-slice-grid relative z-[2] h-[var(--shelf-top-h)]"
      >
        <img
          src={topLeftUrl}
          alt=""
          width={300}
          height={289}
          draggable={false}
          className="wooden-shelf-tile-side"
        />
        <img
          src={topCenterUrl}
          alt=""
          width={269}
          height={289}
          draggable={false}
          className="wooden-shelf-tile-center"
        />
        <img
          src={topRightUrl}
          alt=""
          width={298}
          height={289}
          draggable={false}
          className="wooden-shelf-tile-side"
        />
      </div>

      {/* Dynamic middle bays */}
      {rows.map((shelfBooks, shelfIdx) => {
        const showTrailingCandles =
          shelfIdx === rows.length - 1 && shelfBooks.length < booksPerRow;

        return (
          <div key={shelfIdx} style={{ contain: 'layout style' }} className="relative">
            {/* 9-slice wooden background layer: back bay + recessed AO + solid wooden plank */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col"
            >
              <div className="wooden-shelf-slice-grid relative z-0 -my-px flex-1 min-h-0">
                <img
                  src={middleLeftBayUrl}
                  alt=""
                  width={300}
                  height={327}
                  draggable={false}
                  className="wooden-shelf-tile-side"
                />
                <div
                  className="wooden-shelf-tile-center wooden-shelf-bay-repeat"
                  style={{ backgroundImage: `url("${middleCenterBayUrl}")` }}
                />
                <img
                  src={middleRightBayUrl}
                  alt=""
                  width={298}
                  height={327}
                  draggable={false}
                  className="wooden-shelf-tile-side"
                />
              </div>

              <div
                aria-hidden="true"
                className="wooden-shelf-bay-ao pointer-events-none absolute top-0 z-[1]"
                style={{
                  left: 'var(--shelf-inset-l)',
                  right: 'var(--shelf-inset-r)',
                  bottom: 'var(--shelf-plank-h)',
                }}
              />

              <div className="wooden-shelf-slice-grid relative z-[2] h-[var(--shelf-plank-h)] shrink-0">
                <img
                  src={middleLeftPlankUrl}
                  alt=""
                  width={300}
                  height={39}
                  draggable={false}
                  className="wooden-shelf-tile-side"
                />
                <img
                  src={middleCenterPlankUrl}
                  alt=""
                  width={269}
                  height={39}
                  draggable={false}
                  className="wooden-shelf-tile-center"
                />
                <img
                  src={middleRightPlankUrl}
                  alt=""
                  width={298}
                  height={39}
                  draggable={false}
                  className="wooden-shelf-tile-side"
                />
              </div>
            </div>

            {/* Foreground books grid: covers + info grouped inside the bay strictly above the plank */}
            <div className="wooden-shelf-bay-content relative z-10">
              <div
                className="grid gap-x-2 sm:gap-x-4 lg:gap-x-6 items-start"
                style={{
                  gridTemplateColumns: `repeat(${booksPerRow}, minmax(0, 1fr))`,
                }}
              >
                {shelfBooks.map((book) => {
                  const { authorLabel, stock } = getBookMeta(book);
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="group min-w-0 flex flex-col justify-start text-left rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-container"
                    >
                      <BookCard
                        coverUrl={book.cover_url}
                        title={book.title}
                        author={book.authors?.[0]?.name}
                        seed={book.id}
                        unavailable={stock.isOutOfStock}
                        size="md"
                        className="w-full"
                      />
                      <div className="mt-2.5 sm:mt-3 min-w-0 w-full px-0.5 flex flex-col gap-0.5">
                        <h4 className="book-title text-[11px] sm:text-[14px] leading-[1.24] min-h-[calc(1.24em*2)] text-[#FFF9F0] [text-shadow:0_1px_2px_rgba(24,11,4,0.5)] group-hover:text-secondary-container transition-colors">
                          {book.title}
                        </h4>
                        <p className="hidden sm:block truncate text-[12px] leading-[18px] text-[#F0D5B1] [text-shadow:0_1px_1px_rgba(24,11,4,0.45)]">
                          {authorLabel}
                        </p>
                        <div className="pt-1">{renderStockBadge(stock)}</div>
                      </div>
                    </button>
                  );
                })}

              </div>
            </div>

            {showTrailingCandles && (
              <div
                aria-hidden="true"
                style={{
                  bottom: 'calc(var(--shelf-plank-h) - 1px)',
                  right: 'calc(var(--shelf-inset-r) + 14px)',
                }}
                className="pointer-events-none select-none absolute z-[5] flex flex-col items-center"
              >
                <img
                  src={readingCandlesUrl}
                  alt=""
                  width={43}
                  height={59}
                  decoding="async"
                  draggable={false}
                  className="relative z-[1] block h-11 sm:h-14 w-auto"
                />
                <div
                  className="-mt-1 h-2 w-12 sm:w-16 rounded-full"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(36, 17, 6, 0.5) 0%, rgba(36, 17, 6, 0) 72%)',
                  }}
                />
              </div>
            )}
          </div>
        );
      })}

      {/* Bottom 3-slice plinth */}
      <div
        aria-hidden="true"
        className="wooden-shelf-slice-grid relative z-[2] h-[var(--shelf-bottom-h)]"
      >
        <img
          src={bottomLeftUrl}
          alt=""
          width={300}
          height={238}
          draggable={false}
          className="wooden-shelf-tile-side"
        />
        <img
          src={bottomCenterUrl}
          alt=""
          width={269}
          height={238}
          draggable={false}
          className="wooden-shelf-tile-center"
        />
        <img
          src={bottomRightUrl}
          alt=""
          width={298}
          height={238}
          draggable={false}
          className="wooden-shelf-tile-side"
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none mx-3 sm:mx-5 -mt-1.5 h-3.5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(74,48,26,0.22)_0%,rgba(74,48,26,0)_74%)]"
      />
    </div>
  );
};

export const WoodenBookshelf = React.memo(WoodenBookshelfComponent);
