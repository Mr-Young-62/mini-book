import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Trash2,
  User,
} from 'lucide-react';
import {
  formatShortDateId,
  LoanDurationInfo,
  loanStatusLabel,
} from '../../lib/loans';
import type { Book, LoanRecord, LoanStatus } from '../../types/library';
import { BookCard } from '../BookCard';

export type EnrichedLoanRecord = LoanRecord & {
  status: LoanStatus;
  duration: LoanDurationInfo;
};

interface LoanRowCardProps {
  loan: EnrichedLoanRecord;
  index: number;
  linkedBook?: Book;
  isBusy: boolean;
  isConfirmingDelete: boolean;
  onMarkReturned: (loanId: string) => void;
  onReopenLoan: (loanId: string) => void;
  onRequestDelete: (loanId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (loanId: string) => void;
}

function renderStatusBadge(status: LoanStatus) {
  if (status === 'returned') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary-container px-2.5 py-1 text-xs font-semibold text-on-primary-container shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span>{loanStatusLabel[status]}</span>
      </span>
    );
  }
  if (status === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-warning-container px-2.5 py-1 text-xs font-semibold text-on-warning-container shrink-0">
        <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span>{loanStatusLabel[status]}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-secondary-container px-2.5 py-1 text-xs font-semibold text-on-secondary-container shrink-0">
      <Clock3 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
      <span>{loanStatusLabel[status]}</span>
    </span>
  );
}

export const LoanRowCard: React.FC<LoanRowCardProps> = ({
  loan,
  index,
  linkedBook,
  isBusy,
  isConfirmingDelete,
  onMarkReturned,
  onReopenLoan,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}) => {
  const isOverdue = loan.status === 'overdue';

  return (
    <div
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
                <User className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span className="truncate">Peminjam: {loan.borrower_name}</span>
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

      {isConfirmingDelete ? (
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
              onClick={onCancelDelete}
              className="min-h-[40px] touch-target-y px-4 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onConfirmDelete(loan.id)}
              className="min-h-[40px] touch-target-y px-4 rounded-full bg-error text-on-error text-xs font-semibold hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
            >
              {isBusy ? 'Menghapus...' : 'Ya, hapus'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          {loan.status === 'returned' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onReopenLoan(loan.id)}
              className="inline-flex items-center gap-1.5 min-h-[46px] touch-target-y px-4 rounded-full bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{isBusy ? 'Memproses...' : 'Tandai dipinjam lagi'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onMarkReturned(loan.id)}
              className="btn-primary-tactile inline-flex items-center gap-1.5 min-h-[46px] px-5 rounded-full text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>{isBusy ? 'Memproses...' : 'Tandai dikembalikan'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRequestDelete(loan.id)}
            aria-label={`Hapus catatan pinjaman ${loan.item_name}`}
            className="inline-flex items-center justify-center w-11 h-11 touch-target rounded-full bg-error-container/70 text-error hover:bg-error-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
