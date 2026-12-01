import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildCalendarMonthGrid,
  formatDisplayDateId,
  MONTH_NAMES_ID,
  parseIsoDate,
  shiftCalendarMonth,
  WEEKDAY_LABELS_ID,
} from '../lib/datePicker';
import { toLocalDateString } from '../lib/loans';

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  minDate?: string;
  maxDate?: string;
  placeholder?: string;
  ariaLabel?: string;
}

const POPOVER_WIDTH = 304;
const POPOVER_ESTIMATED_HEIGHT = 348;

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = 'Pilih tanggal',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(max-width: 639px)').matches;
  });

  const todayIso = toLocalDateString();
  const parsedValue = useMemo(() => parseIsoDate(value), [value]);
  const parsedToday = useMemo(() => parseIsoDate(todayIso), [todayIso]);

  const initialCursor = parsedValue ?? parsedToday ?? { year: 2026, month: 0, day: 1 };
  const [viewYear, setViewYear] = useState(initialCursor.year);
  const [viewMonth, setViewMonth] = useState(initialCursor.month);
  const [coords, setCoords] = useState<{ top: number; left: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    placeAbove: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const media = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;

    const rect = trigger.getBoundingClientRect();
    const margin = 12;
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - margin * 2);
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placeAbove = spaceBelow < POPOVER_ESTIMATED_HEIGHT && spaceAbove > spaceBelow;

    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const left = Math.min(Math.max(margin, rect.left), maxLeft);
    const top = placeAbove
      ? Math.max(margin, rect.top - 8)
      : Math.min(window.innerHeight - margin, rect.bottom + 8);

    setCoords({ top, left, placeAbove });
  }, []);

  const openPicker = () => {
    const cursor = parseIsoDate(value) ?? parseIsoDate(todayIso) ?? { year: 2026, month: 0, day: 1 };
    setViewYear(cursor.year);
    setViewMonth(cursor.month);
    setOpen(true);
  };

  const closePicker = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus({ preventScroll: true });
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!open || isMobile) return undefined;
    updatePopoverPosition();

    const handleReposition = () => updatePopoverPosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, isMobile, updatePopoverPosition]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closePicker(true);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      closePicker(false);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, closePicker]);

  const cells = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const isDisabledIso = (iso: string): boolean => {
    if (minDate && iso < minDate) return true;
    if (maxDate && iso > maxDate) return true;
    return false;
  };

  const handleSelectDate = (iso: string) => {
    if (isDisabledIso(iso)) return;
    onChange(iso);
    closePicker(true);
  };

  const handleShiftMonth = (delta: number) => {
    const shifted = shiftCalendarMonth(viewYear, viewMonth, delta);
    setViewYear(shifted.year);
    setViewMonth(shifted.month);
  };

  const todayDisabled = isDisabledIso(todayIso);
  const displayLabel = formatDisplayDateId(value, placeholder);

  const calendarCard = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-modal={isMobile ? 'true' : undefined}
      aria-label={`Kalender ${MONTH_NAMES_ID[viewMonth]} ${viewYear}`}
      onClick={(event) => event.stopPropagation()}
      className={
        isMobile
          ? 'w-full max-w-sm rounded-t-[24px] bg-surface-container-lowest border-t border-outline-variant/85 p-4 pb-[calc(1.1rem+env(safe-area-inset-bottom,0px))] shadow-[0_-10px_36px_rgba(74,56,38,0.18)] modal-sheet-enter'
          : 'w-[304px] max-w-[calc(100vw-24px)] rounded-[20px] bg-surface-container-lowest border border-outline-variant/85 p-3.5 shadow-[0_18px_42px_rgba(74,56,38,0.16)] surface-reveal'
      }
    >
      <div className="flex items-center justify-between gap-2 pb-2.5">
        <button
          type="button"
          onClick={() => handleShiftMonth(-1)}
          aria-label="Bulan sebelumnya"
          className="inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>

        <div className="text-sm font-bold text-on-surface tracking-[-0.01em] select-none">
          {MONTH_NAMES_ID[viewMonth]} {viewYear}
        </div>

        <button
          type="button"
          onClick={() => handleShiftMonth(1)}
          aria-label="Bulan berikutnya"
          className="inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 pb-1.5 text-center">
        {WEEKDAY_LABELS_ID.map((day) => (
          <div
            key={day}
            className="py-1 text-[11px] font-semibold text-on-surface-subtle select-none"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const isSelected = value === cell.iso;
          const isToday = todayIso === cell.iso;
          const disabled = isDisabledIso(cell.iso);

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={disabled}
              aria-label={formatDisplayDateId(cell.iso)}
              aria-pressed={isSelected}
              onClick={() => handleSelectDate(cell.iso)}
              className={`h-9 w-full rounded-full text-xs tabular-nums transition-colors flex items-center justify-center ${
                disabled
                  ? 'opacity-35 cursor-not-allowed text-on-surface-subtle'
                  : isSelected
                  ? 'bg-primary text-on-primary font-bold shadow-[0_2px_8px_rgba(27,109,67,0.28)]'
                  : isToday
                  ? 'bg-secondary-container/75 text-on-secondary-container font-semibold ring-1 ring-secondary/45 hover:bg-secondary-container'
                  : cell.inCurrentMonth
                  ? 'text-on-surface font-medium hover:bg-surface-container'
                  : 'text-on-surface-subtle/55 hover:bg-surface-container/60'
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 pt-2.5 border-t border-outline-variant flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={todayDisabled}
          onClick={() => handleSelectDate(todayIso)}
          className="min-h-[36px] touch-target-y rounded-full px-3 text-xs font-semibold text-on-primary-container bg-primary-container/70 hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Hari ini
        </button>
        <button
          type="button"
          onClick={() => closePicker(true)}
          className="min-h-[36px] touch-target-y rounded-full px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        >
          Tutup
        </button>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => (open ? closePicker(false) : openPicker())}
        className={`w-full min-h-[48px] px-4 rounded-[14px] text-sm flex items-center justify-between gap-2 text-left transition-[background-color,border-color,box-shadow] cursor-pointer focus:outline-none ${
          open
            ? 'bg-surface-container-high border border-secondary/60 ring-2 ring-secondary/25'
            : 'bg-surface-container hover:bg-surface-container-high border border-transparent focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25'
        } ${parsedValue ? 'text-on-surface font-medium' : 'text-on-surface-variant'}`}
      >
        <span className="truncate tabular-nums">{displayLabel}</span>
        <Calendar
          className={`w-4 h-4 shrink-0 transition-colors ${
            open ? 'text-primary' : 'text-on-surface-variant'
          }`}
          strokeWidth={1.6}
          aria-hidden="true"
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          isMobile ? (
            <div
              onClick={() => closePicker(false)}
              className="fixed inset-0 z-[120] flex items-end justify-center bg-black/45 modal-backdrop-enter"
            >
              {calendarCard}
            </div>
          ) : (
            <div
              style={{
                position: 'fixed',
                left: `${coords.left}px`,
                top: `${coords.top}px`,
                transform: coords.placeAbove ? 'translateY(-100%)' : undefined,
                zIndex: 120,
              }}
            >
              {calendarCard}
            </div>
          ),
          document.body,
        )}
    </>
  );
};
