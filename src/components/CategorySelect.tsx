import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, LayoutGrid, Search, X } from 'lucide-react';
import { getCategorySwatch } from '../lib/categoryColor';
import { CategoryOption, filterCategoryOptions } from '../lib/categoryOptions';

interface CategorySelectProps {
  value: string;
  options: readonly CategoryOption[];
  totalCount: number;
  onChange: (value: string) => void;
}

interface VisibleCategoryItem {
  value: string;
  label: string;
  count: number;
  isAll: boolean;
}

/**
 * Custom Material 3 category filter picker with desktop popover and mobile bottom sheet.
 */
export const CategorySelect: React.FC<CategorySelectProps> = ({
  value,
  options,
  totalCount,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(max-width: 639px)').matches;
  });

  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const keyboardNavRef = useRef(false);
  const highlightedIndexRef = useRef(highlightedIndex);
  highlightedIndexRef.current = highlightedIndex;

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

  const activeOption = useMemo(() => {
    if (value === 'all') return null;
    return (
      options.find((opt) => opt.name.toLowerCase() === value.toLowerCase()) ?? {
        name: value,
        count: 0,
      }
    );
  }, [options, value]);

  const isFiltered = activeOption !== null;

  const filtered = useMemo(
    () => filterCategoryOptions(options, query),
    [options, query],
  );

  const visibleItems = useMemo<VisibleCategoryItem[]>(() => {
    const items: VisibleCategoryItem[] = [];
    if (filtered.includeAll) {
      items.push({
        value: 'all',
        label: 'Semua kategori',
        count: totalCount,
        isAll: true,
      });
    }
    for (const opt of filtered.options) {
      items.push({
        value: opt.name,
        label: opt.name,
        count: opt.count,
        isAll: false,
      });
    }
    return items;
  }, [filtered, totalCount]);

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  };

  const openMenu = () => {
    setQuery('');
    const selectedIdx =
      value === 'all'
        ? 0
        : options.findIndex((opt) => opt.name.toLowerCase() === value.toLowerCase()) + 1;
    setHighlightedIndex(selectedIdx > 0 ? selectedIdx : 0);
    keyboardNavRef.current = false;
    setOpen(true);
  };

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    closeMenu(true);
  };

  useEffect(() => {
    if (!open || isMobile) return undefined;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        closeMenu(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || !isMobile || typeof document === 'undefined') return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return;

    const frame = requestAnimationFrame(() => {
      if (!isMobile) {
        if (options.length > 6) {
          searchInputRef.current?.focus();
        } else {
          optionRefs.current[highlightedIndexRef.current]?.focus();
        }
      } else {
        sheetRef.current?.focus();
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [open, isMobile, options.length]);

  useEffect(() => {
    if (!open || !keyboardNavRef.current) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
    keyboardNavRef.current = false;
  }, [open, highlightedIndex]);

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      openMenu();
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
      return;
    }

    if (visibleItems.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      keyboardNavRef.current = true;
      setHighlightedIndex((prev) => (prev + 1) % visibleItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      keyboardNavRef.current = true;
      setHighlightedIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      keyboardNavRef.current = true;
      setHighlightedIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      keyboardNavRef.current = true;
      setHighlightedIndex(visibleItems.length - 1);
    } else if (event.key === 'Enter') {
      const target = event.target as HTMLElement | null;
      if (target?.dataset.categoryAction === 'true') {
        return;
      }
      const current = visibleItems[highlightedIndex];
      if (current) {
        event.preventDefault();
        handleSelect(current.value);
      }
    }
  };

  const showSearch = options.length > 6;
  const hasDividerAfterAll = filtered.includeAll && filtered.options.length > 0;

  const renderMenuBody = () => (
    <>
      {showSearch && (
        <div className="relative">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlightedIndex(0);
            }}
            placeholder="Cari kategori..."
            aria-label="Cari kategori"
            className="w-full min-h-[40px] pl-9 pr-8 py-2 text-[13px] rounded-[12px] bg-surface-container/85 border border-transparent text-on-surface placeholder-on-surface-variant focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25"
          />
          {query && (
            <button
              type="button"
              data-category-action="true"
              aria-label="Hapus pencarian kategori"
              onClick={() => {
                setQuery('');
                setHighlightedIndex(0);
                searchInputRef.current?.focus();
              }}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div
        id={listboxId}
        role="listbox"
        aria-label="Daftar kategori"
        className="category-menu-scroll overflow-y-auto flex-1 max-h-[280px] sm:max-h-[272px] space-y-0.5 pr-0.5"
      >
        {visibleItems.length === 0 ? (
          <p className="py-6 text-center text-xs font-medium text-on-surface-variant">
            Kategori tidak ditemukan
          </p>
        ) : (
          visibleItems.map((item, idx) => {
            const isSelected =
              item.isAll
                ? value === 'all'
                : value.toLowerCase() === item.value.toLowerCase();
            const isHighlighted = idx === highlightedIndex;
            const swatch = item.isAll ? null : getCategorySwatch(item.label);

            return (
              <React.Fragment key={item.isAll ? '__all__' : item.value}>
                <button
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(item.value)}
                  className={`min-h-[46px] sm:min-h-[40px] w-full rounded-[12px] px-3 py-2 flex items-center justify-between gap-2.5 text-left text-[13px] transition-colors ${
                    isSelected
                      ? 'bg-primary-container/75 text-on-primary-container font-semibold'
                      : isHighlighted
                        ? 'bg-surface-container text-on-surface font-medium'
                        : 'text-on-surface font-medium hover:bg-surface-container/85'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.isAll ? (
                      <LayoutGrid
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-on-primary-container' : 'text-on-surface-variant'
                        }`}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${swatch?.dotBg ?? 'bg-primary'}`}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate" title={item.label}>
                      {item.label}
                    </span>
                  </span>

                  <span className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full ${
                        isSelected
                          ? 'bg-surface-container-lowest/85 text-on-primary-container'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {item.count}
                    </span>
                    {isSelected && (
                      <Check
                        className="h-4 w-4 text-primary shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>

                {item.isAll && hasDividerAfterAll && (
                  <div
                    className="my-1 border-b border-outline-variant/60"
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label="Filter kategori"
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full sm:w-auto sm:min-w-[192px] sm:max-w-[248px] min-h-[46px] px-3.5 py-2.5 rounded-[16px] flex items-center justify-between gap-2 text-[13px] font-semibold transition-colors ${
          isFiltered
            ? 'bg-primary-container/80 hover:bg-primary-container text-on-primary-container'
            : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        } ${open ? 'ring-2 ring-secondary/35' : ''}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {isFiltered ? (
            <>
              <span
                className={`h-2.5 w-2.5 rounded-full shrink-0 ${getCategorySwatch(activeOption.name).dotBg}`}
                aria-hidden="true"
              />
              <span className="truncate">{activeOption.name}</span>
            </>
          ) : (
            <>
              <LayoutGrid
                className="h-4 w-4 shrink-0 text-on-surface-variant"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="truncate">Semua kategori</span>
            </>
          )}
        </span>

        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            isFiltered ? 'text-on-primary-container/80' : 'text-on-surface-variant'
          } ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open && !isMobile && (
        <div
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 max-w-[calc(100vw-2rem)] rounded-[20px] bg-surface-container-lowest border border-outline-variant/85 shadow-[0_14px_34px_rgba(74,56,38,0.16)] p-2 flex flex-col gap-1.5 dropdown-popover-enter"
        >
          {renderMenuBody()}
        </div>
      )}

      {open &&
        isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                closeMenu(true);
              }
            }}
            className="fixed inset-0 z-[80] flex items-end bg-black/45 modal-backdrop-enter"
          >
            <div
              ref={sheetRef}
              tabIndex={-1}
              onKeyDown={handleMenuKeyDown}
              className="w-full max-h-[78dvh] flex flex-col gap-2 rounded-t-[24px] bg-surface-container-lowest px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-xl modal-sheet-enter focus:outline-none"
            >
              <div className="w-9 h-1 rounded-full bg-outline-variant mx-auto mb-1" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3 pb-1">
                <div>
                  <h2 className="text-[15px] font-bold text-on-surface leading-tight">
                    Filter kategori
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    {options.length} kategori
                  </p>
                </div>
                <button
                  type="button"
                  data-category-action="true"
                  aria-label="Tutup filter kategori"
                  onClick={() => closeMenu(true)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              {renderMenuBody()}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
