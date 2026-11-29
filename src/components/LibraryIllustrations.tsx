import React from 'react';
import bookStackUrl from '../assets/book-stack.svg';
import libraryCardUrl from '../assets/library-card.svg';
import magnifierUrl from '../assets/magnifier.svg';
import openBookUrl from '../assets/open-book.svg';
import readingCandlesUrl from '../assets/reading-candles.svg';
import stickyNoteUrl from '../assets/sticky-note.svg';

interface EmptyIllustrationProps {
  compact?: boolean;
  className?: string;
}

export const ReadingCornerEmptyIllustration: React.FC<EmptyIllustrationProps> = ({
  compact = false,
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none flex flex-col items-center ${className}`}
    >
      <div className="relative inline-flex flex-col items-center px-6 pt-3 pb-2 rounded-full bg-[radial-gradient(closest-side,rgba(232,162,36,0.14),rgba(27,109,67,0.05)_58%,transparent_100%)]">
        <div className="relative z-10 flex items-end justify-center gap-3 px-2 drop-shadow-[0_4px_8px_rgba(74,50,31,0.12)]">
          <img
            src={bookStackUrl}
            alt=""
            width={159}
            height={224}
            className={compact ? 'block h-16 w-auto' : 'block h-22 w-auto'}
          />
          <img
            src={readingCandlesUrl}
            alt=""
            width={43}
            height={59}
            className={compact ? 'block h-7 w-auto' : 'block h-9 w-auto'}
          />
        </div>
        <div className="h-2.5 w-32 rounded-full bg-[#4A321F]/12 blur-[2px] -mt-1" />
      </div>
    </div>
  );
};

interface SimpleIllustrationProps {
  className?: string;
}

export const EmptySearchIllustration: React.FC<SimpleIllustrationProps> = ({
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none flex flex-col items-center ${className}`}
    >
      <div className="relative inline-flex flex-col items-center px-5 pt-2.5 pb-1.5 rounded-full bg-[radial-gradient(closest-side,rgba(232,162,36,0.14),rgba(27,109,67,0.05)_58%,transparent_100%)]">
        <img
          src={magnifierUrl}
          alt=""
          width={72}
          height={72}
          className="relative z-10 block h-11 w-auto drop-shadow-[0_4px_8px_rgba(74,50,31,0.12)]"
        />
        <div className="h-2 w-16 rounded-full bg-[#4A321F]/12 blur-[2px] -mt-0.5" />
      </div>
    </div>
  );
};

export const EmptyLoansIllustration: React.FC<SimpleIllustrationProps> = ({
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none flex flex-col items-center ${className}`}
    >
      <div className="relative inline-flex flex-col items-center px-6 pt-3 pb-2 rounded-full bg-[radial-gradient(closest-side,rgba(232,162,36,0.14),rgba(27,109,67,0.05)_58%,transparent_100%)]">
        <div className="relative z-10 flex items-end justify-center gap-3 px-2 drop-shadow-[0_4px_8px_rgba(74,50,31,0.12)]">
          <img
            src={bookStackUrl}
            alt=""
            width={159}
            height={224}
            className="block h-16 w-auto"
          />
          <img
            src={libraryCardUrl}
            alt=""
            width={116}
            height={78}
            className="block h-10 w-auto"
          />
        </div>
        <div className="h-2.5 w-32 rounded-full bg-[#4A321F]/12 blur-[2px] -mt-1" />
      </div>
    </div>
  );
};

export const ScannerPreviewEmptyIllustration: React.FC<SimpleIllustrationProps> = ({
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none flex flex-col items-center ${className}`}
    >
      <div className="relative inline-flex flex-col items-center px-6 pt-3 pb-2 rounded-full bg-[radial-gradient(closest-side,rgba(232,162,36,0.14),rgba(27,109,67,0.05)_58%,transparent_100%)]">
        <div className="relative z-10 flex items-end justify-center px-3 drop-shadow-[0_4px_8px_rgba(74,50,31,0.12)]">
          <img
            src={openBookUrl}
            alt=""
            width={128}
            height={90}
            className="block h-[70px] w-auto"
          />
          <img
            src={magnifierUrl}
            alt=""
            width={72}
            height={72}
            className="block h-10 w-auto -ml-4 mb-0.5 relative z-10"
          />
        </div>
        <div className="h-2.5 w-32 rounded-full bg-[#4A321F]/12 blur-[2px] -mt-1" />
      </div>
    </div>
  );
};

export const LoanEmptyCardAccent: React.FC<SimpleIllustrationProps> = ({
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none shrink-0 flex items-end gap-2 rounded-2xl bg-surface-container-low/80 px-3 py-2 drop-shadow-[0_3px_6px_rgba(74,50,31,0.12)] ${className}`}
    >
      <img
        src={bookStackUrl}
        alt=""
        width={159}
        height={224}
        className="block h-12 w-auto"
      />
      <img
        src={readingCandlesUrl}
        alt=""
        width={43}
        height={59}
        className="block h-5.5 w-auto"
      />
    </div>
  );
};

export const EmptyNotesAccent: React.FC<SimpleIllustrationProps> = ({
  className = '',
}) => {
  return (
    <img
      src={stickyNoteUrl}
      alt=""
      aria-hidden="true"
      width={68}
      height={68}
      className={`pointer-events-none select-none block h-8 w-auto shrink-0 drop-shadow-[0_3px_6px_rgba(74,50,31,0.12)] ${className}`}
    />
  );
};
