import React from 'react';

interface SkeletonProps {
  className?: string;
  tone?: 'default' | 'strong';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  tone = 'default',
}) => (
  <div
    aria-hidden="true"
    className={`${tone === 'strong' ? 'skeleton-strong' : 'skeleton'} ${className}`}
  />
);

interface BookCardSkeletonProps {
  className?: string;
  framed?: boolean;
  showFooter?: boolean;
}

export const BookCardSkeleton: React.FC<BookCardSkeletonProps> = ({
  className = '',
  framed = false,
  showFooter = false,
}) => {
  const inner = (
    <>
      <div className="w-full">
        <Skeleton
          tone="strong"
          className="aspect-[136/223] w-full rounded-[12px]"
        />
        <div className="mt-2.5 px-0.5 space-y-1.5">
          <Skeleton className="h-3.5 w-11/12 rounded-full" />
          <Skeleton className="h-3.5 w-3/5 rounded-full" />
          <Skeleton className="h-3 w-2/3 rounded-full" />
        </div>
      </div>

      {showFooter ? (
        <div className="mt-2.5 pt-0.5 flex items-center justify-between gap-2">
          <Skeleton className="h-3 w-16 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ) : (
        <div className="mt-2 px-0.5">
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      )}
    </>
  );

  if (framed) {
    return (
      <div
        className={`rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-3 flex flex-col justify-between ${className}`}
      >
        {inner}
      </div>
    );
  }

  return <div className={`flex flex-col ${className}`}>{inner}</div>;
};

export const PageLoadingShell: React.FC = () => (
  <div
    role="status"
    aria-label="Memuat halaman"
    className="space-y-6 py-2 min-h-[60dvh]"
  >
    <div className="space-y-2.5">
      <Skeleton tone="strong" className="h-8 w-44 rounded-full" />
      <Skeleton className="h-4 w-72 max-w-full rounded-full" />
    </div>

    <div className="h-12 w-full rounded-full bg-surface-container-lowest border border-outline-variant/60 px-4 flex items-center gap-3">
      <Skeleton tone="strong" className="h-4 w-4 rounded-full shrink-0" />
      <Skeleton className="h-4 w-48 max-w-full rounded-full" />
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((idx) => (
        <BookCardSkeleton key={idx} framed />
      ))}
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {[1, 2].map((idx) => (
        <div
          key={idx}
          className="rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-4 sm:p-5 space-y-3"
        >
          <Skeleton tone="strong" className="h-4 w-36 rounded-full" />
          <Skeleton className="h-3.5 w-full rounded-full" />
          <Skeleton className="h-3.5 w-4/5 rounded-full" />
        </div>
      ))}
    </div>
  </div>
);

interface AuthLoadingShellProps {
  statusLabel?: string;
}

export const AuthLoadingShell: React.FC<AuthLoadingShellProps> = ({
  statusLabel = 'Menghubungkan ke perpustakaan...',
}) => (
  <div
    role="status"
    aria-label={statusLabel}
    className="min-h-[100dvh] bg-surface flex items-center justify-center p-4"
  >
    <div className="w-full max-w-md rounded-[24px] bg-surface-container-lowest border border-outline-variant/75 shadow-[0_2px_10px_rgba(74,56,38,0.06)] p-6 sm:p-7 space-y-5">
      <div className="flex items-center gap-3">
        <Skeleton tone="strong" className="h-11 w-11 rounded-[14px] shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton tone="strong" className="h-5 w-40 rounded-full" />
          <Skeleton className="h-3.5 w-52 max-w-full rounded-full" />
        </div>
      </div>

      <div className="space-y-3 pt-1">
        <Skeleton className="h-12 w-full rounded-[14px]" />
        <Skeleton className="h-12 w-full rounded-[14px]" />
      </div>

      <Skeleton tone="strong" className="h-12 w-full rounded-full" />

      <p className="text-xs text-on-surface-variant text-center">
        {statusLabel}
      </p>
    </div>
  </div>
);
