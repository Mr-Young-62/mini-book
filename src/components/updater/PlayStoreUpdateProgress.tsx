import React from 'react';
import { Check } from 'lucide-react';

export interface PlayStoreUpdateProgressProps {
  active: boolean;
  indeterminate?: boolean;
  ready?: boolean;
  percent: number;
  title: string;
  statusText: string;
  detailText?: string | null;
}

const VIEW_SIZE = 64;
const RADIUS = 28;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Google Play Store-inspired update card with an outer circular progress ring
 * wrapping the app icon during download/install.
 */
export const PlayStoreUpdateProgress: React.FC<PlayStoreUpdateProgressProps> = ({
  active,
  indeterminate = false,
  ready = false,
  percent,
  title,
  statusText,
  detailText,
}) => {
  const clampedPercent = Math.max(0, Math.min(100, percent));
  const dashOffset = ready
    ? 0
    : CIRCUMFERENCE * (1 - clampedPercent / 100);
  const showRing = active || ready;

  return (
    <div
      className="flex items-center gap-3.5 rounded-[16px] bg-surface-container-low p-3"
      role={active ? 'progressbar' : undefined}
      aria-valuenow={active && !indeterminate ? clampedPercent : undefined}
      aria-valuemin={active && !indeterminate ? 0 : undefined}
      aria-valuemax={active && !indeterminate ? 100 : undefined}
      aria-label={active ? statusText : undefined}
    >
      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
        {showRing && (
          <svg
            viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
            className={`absolute inset-0 h-full w-full ${
              active && indeterminate ? 'play-store-ring-spin' : '-rotate-90'
            }`}
            aria-hidden="true"
          >
            <circle
              cx={VIEW_SIZE / 2}
              cy={VIEW_SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              className="text-outline-variant/80"
            />
            <circle
              cx={VIEW_SIZE / 2}
              cy={VIEW_SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={active && indeterminate ? undefined : CIRCUMFERENCE}
              strokeDashoffset={active && indeterminate ? undefined : dashOffset}
              className={`text-primary ${
                active && indeterminate
                  ? 'play-store-ring-dash'
                  : 'transition-[stroke-dashoffset] duration-300 ease-standard'
              }`}
            />
          </svg>
        )}

        <img
          src="/icons/icon-192.png"
          alt="MeelieFont"
          className={`object-cover shadow-[0_2px_8px_rgba(44,34,30,0.18)] transition-all duration-300 ease-standard ${
            active
              ? 'h-11 w-11 rounded-full scale-[0.88]'
              : ready
                ? 'h-12 w-12 rounded-[14px] scale-100'
                : 'h-13 w-13 rounded-[15px] scale-100 ring-1 ring-outline-variant/70'
          }`}
        />

        {ready && !active && (
          <span
            className="absolute bottom-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary ring-2 ring-surface-container-low"
            aria-hidden="true"
          >
            <Check className="h-3 w-3" strokeWidth={2.5} />
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-xs font-bold text-on-surface">{title}</p>
        <p
          className={`text-xs font-semibold tabular-nums ${
            ready ? 'text-primary' : active ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          {statusText}
        </p>
        {detailText && (
          <p className="text-[11px] tabular-nums text-on-surface-subtle">{detailText}</p>
        )}
      </div>
    </div>
  );
};
