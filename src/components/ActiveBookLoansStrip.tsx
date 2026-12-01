import React from 'react';
import { AlertTriangle, ArrowUpRight, User } from 'lucide-react';
import type { LoanRecord } from '../types/library';
import { formatShortDateId, getLoanDuration, getLoanStatus, toLocalDateString } from '../lib/loans';

interface ActiveBookLoansStripProps {
  loans: readonly LoanRecord[];
  onOpenLoans?: () => void;
}

/**
 * Compact summary card displaying active borrowers and due dates for a single book.
 */
export const ActiveBookLoansStrip: React.FC<ActiveBookLoansStripProps> = ({
  loans,
  onOpenLoans,
}) => {
  if (loans.length === 0) return null;

  const today = toLocalDateString();
  const hasOverdue = loans.some((loan) => getLoanStatus(loan, today) === 'overdue');

  return (
    <div
      className={`rounded-[14px] border p-3 sm:p-3.5 space-y-2 ${
        hasOverdue
          ? 'bg-warning-container/35 border-warning/25'
          : 'bg-secondary-container/35 border-secondary/25'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface">
          <User className="h-3.5 w-3.5 text-on-surface-variant shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Sedang dipinjam ({loans.length})</span>
        </div>

        {onOpenLoans && (
          <button
            type="button"
            onClick={onOpenLoans}
            className="min-h-[34px] touch-target-y inline-flex items-center gap-1 rounded-full bg-surface-container-lowest/90 hover:bg-surface-container-lowest px-3 text-[11px] font-semibold text-on-surface transition-colors"
          >
            <span>Lihat di Pinjaman</span>
            <ArrowUpRight className="h-3 w-3 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="divide-y divide-outline-variant/60">
        {loans.map((loan) => {
          const status = getLoanStatus(loan, today);
          const duration = getLoanDuration(loan, today);
          const isOverdue = status === 'overdue';

          return (
            <div
              key={loan.id}
              className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-on-surface truncate">
                  {loan.borrower_name}
                </div>
                <div className="text-[11.5px] text-on-surface-variant tabular-nums">
                  Tenggat {formatShortDateId(loan.due_date)}
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums inline-flex items-center gap-1 ${
                  isOverdue
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                {isOverdue && (
                  <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{duration.deadlineLabel}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
