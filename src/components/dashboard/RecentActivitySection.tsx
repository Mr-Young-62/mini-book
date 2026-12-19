import React from 'react';
import {
  Archive,
  BookMarked,
  CalendarClock,
  Clock3,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { formatActivityDescription } from '../../lib/activityLog';
import type { ActivityLog } from '../../types/library';
import { EmptyNotesAccent } from '../LibraryIllustrations';
import { Skeleton } from '../Skeleton';

const getActivityBadgeStyle = (action: string): string => {
  switch (action) {
    case 'BOOK_ADDED':
    case 'BOOK_RESTORED':
    case 'LOAN_RETURNED':
      return 'bg-primary-container/65 text-on-primary-container';
    case 'LOAN_CREATED':
    case 'LOAN_REOPENED':
      return 'bg-secondary-container/70 text-on-secondary-container';
    case 'BOOK_UPDATED':
      return 'bg-sky-container/65 text-on-sky-container';
    case 'BOOK_ARCHIVED':
    case 'LOAN_DELETED':
      return 'bg-tertiary-container/60 text-on-tertiary-container';
    default:
      return 'bg-surface-container text-on-surface-variant';
  }
};

const getActivityIconMeta = (action: string) => {
  switch (action) {
    case 'BOOK_ADDED':
      return {
        Icon: BookMarked,
        tileClass: 'bg-primary-container/55 text-primary',
      };
    case 'BOOK_RESTORED':
      return {
        Icon: RotateCcw,
        tileClass: 'bg-primary-container/55 text-primary',
      };
    case 'LOAN_RETURNED':
      return {
        Icon: CalendarClock,
        tileClass: 'bg-primary-container/55 text-primary',
      };
    case 'LOAN_CREATED':
    case 'LOAN_REOPENED':
      return {
        Icon: CalendarClock,
        tileClass: 'bg-secondary-container/60 text-on-secondary-container',
      };
    case 'BOOK_UPDATED':
      return {
        Icon: Pencil,
        tileClass: 'bg-sky-container/60 text-sky',
      };
    case 'BOOK_ARCHIVED':
    case 'LOAN_DELETED':
      return {
        Icon: Archive,
        tileClass: 'bg-tertiary-container/55 text-tertiary',
      };
    default:
      return {
        Icon: Clock3,
        tileClass: 'bg-surface-container text-on-surface-variant',
      };
  }
};

const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  BOOK_ADDED: 'Buku ditambahkan',
  BOOK_UPDATED: 'Data buku diubah',
  BOOK_ARCHIVED: 'Buku diarsipkan',
  BOOK_RESTORED: 'Buku dipulihkan',
  LOAN_CREATED: 'Pinjaman baru',
  LOAN_RETURNED: 'Pinjaman kembali',
  LOAN_REOPENED: 'Pinjaman dibuka lagi',
  LOAN_DELETED: 'Catatan pinjaman dihapus',
};

const formatActivityAction = (action: string): string => {
  const mapped = ACTIVITY_ACTION_LABELS[action];
  if (mapped) return mapped;
  return action
    .toLowerCase()
    .split('_')
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ');
};

interface RecentActivitySectionProps {
  logs: readonly ActivityLog[];
  bookTitleById: ReadonlyMap<string, string>;
  loading: boolean;
}

export const RecentActivitySection: React.FC<RecentActivitySectionProps> = ({
  logs,
  bookTitleById,
  loading,
}) => (
  <section className="space-y-2.5">
    <div className="flex items-center justify-between gap-2 text-on-surface">
      <div className="flex items-center gap-2">
        <Clock3 className="h-4 w-4 text-tertiary" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-[15px] sm:text-[18px] font-semibold tracking-[-0.01em] leading-[1.3]">
          Aktivitas terbaru
        </h2>
      </div>
      {logs.length > 0 && (
        <span className="text-xs font-medium text-on-surface-variant tabular-nums">
          {Math.min(logs.length, 4)} catatan terakhir
        </span>
      )}
    </div>

    <div className="rounded-[20px] bg-surface-container-lowest border border-outline-variant/75 shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden">
      {loading ? (
        <div
          role="status"
          aria-label="Memuat aktivitas terbaru"
          className="divide-y divide-outline-variant"
        >
          {[1, 2, 3].map((idx) => (
            <div
              key={`activity-skeleton-${idx}`}
              className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5"
            >
              <Skeleton tone="strong" className="mt-0.5 h-9 w-9 rounded-[12px] shrink-0" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-4/5 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <div className="shrink-0 space-y-1.5 pt-0.5 flex flex-col items-end">
                <Skeleton className="h-3 w-12 rounded-full" />
                <Skeleton className="h-2.5 w-9 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="flex items-center gap-3.5 px-4 py-4 sm:px-5 text-[13px] sm:text-[14px] leading-[1.55] text-on-surface-subtle">
          <EmptyNotesAccent />
          <p>
            Belum ada catatan aktivitas. Penambahan, perubahan, atau pengarsipan buku akan tercatat di sini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-outline-variant">
          {logs.slice(0, 4).map((log, index) => {
            const { Icon: ActionIcon, tileClass } = getActivityIconMeta(log.action);
            const timestamp = new Date(log.created_at);
            const descriptionText = formatActivityDescription(
              log.description,
              bookTitleById,
            );

            return (
              <div
                key={log.id}
                style={{ '--stagger-index': index } as React.CSSProperties}
                className="stagger-row flex items-start gap-3.5 px-4 py-3.5 sm:px-5 hover:bg-surface-container-low/60 transition-colors"
              >
                <div
                  aria-hidden="true"
                  className={`mt-0.5 h-9 w-9 rounded-[12px] shrink-0 flex items-center justify-center ${tileClass}`}
                >
                  <ActionIcon className="h-4 w-4" strokeWidth={1.75} />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[13.5px] sm:text-[14px] font-medium leading-[1.45] text-on-surface">
                    {descriptionText}
                  </p>
                  <div>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getActivityBadgeStyle(log.action)}`}
                    >
                      {formatActivityAction(log.action)}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-right pt-0.5 tabular-nums">
                  <div className="text-xs font-medium text-on-surface-variant">
                    {timestamp.toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </div>
                  <div className="text-[11px] text-on-surface-subtle">
                    {timestamp.toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </section>
);
