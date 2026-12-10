import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import type { UserRole } from '../types/library';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

export type RoleOption = SelectOption<UserRole>;

interface OptionSelectProps<T extends string> {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (nextValue: T) => void;
  ariaLabel: string;
  sheetTitle?: string;
  closeLabel?: string;
  triggerId?: string;
  triggerClassName?: string;
  matchTriggerWidth?: boolean;
  disabled?: boolean;
}

interface RoleSelectProps {
  value: UserRole;
  options: readonly RoleOption[];
  onChange: (role: UserRole) => void;
  ariaLabel: string;
  disabled?: boolean;
}

const POPOVER_WIDTH = 244;
const POPOVER_ESTIMATED_HEIGHT = 248;

/**
 * Custom Warm Paper selector with desktop portal popover and mobile bottom sheet.
 */
export function OptionSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  sheetTitle = 'Pilih opsi',
  closeLabel = 'Tutup pilihan',
  triggerId,
  triggerClassName,
  matchTriggerWidth = false,
  disabled = false,
}: OptionSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(max-width: 639px)').matches;
  });
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    width: POPOVER_WIDTH,
    placeAbove: false,
  });

  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
    const desiredWidth = matchTriggerWidth ? Math.max(POPOVER_WIDTH, rect.width) : POPOVER_WIDTH;
    const width = Math.min(desiredWidth, window.innerWidth - margin * 2);
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placeAbove = spaceBelow < POPOVER_ESTIMATED_HEIGHT && spaceAbove > spaceBelow;

    const preferredLeft = matchTriggerWidth ? rect.left : rect.right - width;
    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const left = Math.min(Math.max(margin, preferredLeft), maxLeft);
    const top = placeAbove
      ? Math.max(margin, rect.top - 8)
      : Math.min(window.innerHeight - margin, rect.bottom + 8);

    setCoords({ top, left, width, placeAbove });
  }, [matchTriggerWidth]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const selectedIdx = options.findIndex((opt) => opt.value === value);
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
    setOpen(true);
  }, [disabled, options, value]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus({ preventScroll: true });
      });
    }
  }, []);

  const handleSelect = useCallback(
    (nextValue: T) => {
      onChange(nextValue);
      closeMenu(true);
    },
    [onChange, closeMenu],
  );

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

    const frame = window.requestAnimationFrame(() => {
      const idx = Math.max(0, Math.min(highlightedIndex, options.length - 1));
      optionRefs.current[idx]?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
    // Focus initial selected/highlighted option only when the listbox opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !isMobile || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        return;
      }

      if (event.key === 'Tab') {
        if (isMobile) {
          event.preventDefault();
          return;
        }
        closeMenu(false);
        return;
      }

      if (options.length === 0) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setHighlightedIndex((prev) => {
          const next = (prev + 1) % options.length;
          optionRefs.current[next]?.focus({ preventScroll: true });
          return next;
        });
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setHighlightedIndex((prev) => {
          const next = (prev - 1 + options.length) % options.length;
          optionRefs.current[next]?.focus({ preventScroll: true });
          return next;
        });
      } else if (event.key === 'Home') {
        event.preventDefault();
        setHighlightedIndex(0);
        optionRefs.current[0]?.focus({ preventScroll: true });
      } else if (event.key === 'End') {
        event.preventDefault();
        const last = options.length - 1;
        setHighlightedIndex(last);
        optionRefs.current[last]?.focus({ preventScroll: true });
      } else if (event.key === 'Enter' || event.key === ' ') {
        const active = document.activeElement;
        if (active && menuRef.current?.contains(active)) {
          return;
        }
        event.preventDefault();
        const chosen = options[highlightedIndex];
        if (chosen) handleSelect(chosen.value);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, isMobile, options, highlightedIndex, closeMenu, handleSelect]);

  const activeOption = options.find((opt) => opt.value === value) ?? options[0];

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      openMenu();
    }
  };

  const renderOptions = () => (
    <div
      role="listbox"
      id={listboxId}
      aria-label={ariaLabel}
      className="space-y-1"
    >
      {options.map((opt, index) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              optionRefs.current[index] = el;
            }}
            type="button"
            role="option"
            aria-selected={selected}
            onMouseEnter={() => setHighlightedIndex(index)}
            onClick={() => handleSelect(opt.value)}
            className={`w-full rounded-[12px] px-3 py-2.5 text-left transition-colors flex items-start justify-between gap-2.5 focus:outline-none ${
              selected
                ? 'bg-primary-container/85 text-on-primary-container'
                : highlightedIndex === index
                ? 'bg-surface-container text-on-surface'
                : 'text-on-surface hover:bg-surface-container'
            }`}
          >
            <div className="min-w-0">
              <p className={`text-xs ${selected ? 'font-bold' : 'font-semibold'}`}>
                {opt.label}
              </p>
              {opt.description && (
                <p className="text-[11px] leading-snug text-on-surface-subtle mt-0.5">
                  {opt.description}
                </p>
              )}
            </div>
            {selected && (
              <Check className="w-4 h-4 shrink-0 text-primary mt-0.5" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`${
          triggerClassName ?? 'flex-1 sm:flex-initial sm:min-w-[172px] bg-surface-container hover:bg-surface-container-high border border-transparent'
        } min-h-[44px] rounded-[14px] px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2 text-left transition-[background-color,border-color,box-shadow] cursor-pointer focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed ${
          open
            ? 'bg-surface-container-high border border-secondary/60 ring-2 ring-secondary/25 text-on-surface'
            : 'text-on-surface focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25'
        }`}
      >
        <span className="truncate">{activeOption?.label ?? value}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-on-surface-variant transition-transform duration-150 ${
            open ? 'rotate-180 text-primary' : ''
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          isMobile ? (
            <div
              onClick={() => closeMenu(false)}
              className="fixed inset-0 z-[120] flex items-end justify-center bg-black/45 modal-backdrop-enter"
            >
              <div
                ref={menuRef}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-md rounded-t-[22px] bg-surface-container-lowest border-t border-outline-variant/85 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-[0_-10px_36px_rgba(74,56,38,0.18)] modal-sheet-enter space-y-2.5"
              >
                <div className="mx-auto h-1 w-9 rounded-full bg-outline-variant/80" aria-hidden="true" />
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-sm font-bold text-on-surface">{sheetTitle}</span>
                  <button
                    type="button"
                    onClick={() => closeMenu(true)}
                    aria-label={closeLabel}
                    className="inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                {renderOptions()}
              </div>
            </div>
          ) : (
            <div
              ref={menuRef}
              style={{
                position: 'fixed',
                left: `${coords.left}px`,
                top: `${coords.top}px`,
                width: `${coords.width}px`,
                transform: coords.placeAbove ? 'translateY(-100%)' : undefined,
                zIndex: 120,
              }}
              onClick={(event) => event.stopPropagation()}
              className="max-w-[calc(100vw-24px)] rounded-[16px] bg-surface-container-lowest border border-outline-variant/85 p-1.5 shadow-[0_14px_34px_rgba(74,56,38,0.14)] surface-reveal"
            >
              {renderOptions()}
            </div>
          ),
          document.body,
        )}
    </>
  );
}

/**
 * Custom Warm Paper role selector with desktop portal popover and mobile bottom sheet.
 */
export const RoleSelect: React.FC<RoleSelectProps> = (props) => (
  <OptionSelect<UserRole>
    {...props}
    sheetTitle="Pilih peran pengguna"
    closeLabel="Tutup pemilih peran"
  />
);
