import React from 'react';
import { BookCheck, Clock3, Slash } from 'lucide-react';
import type { BookStockInfo } from '../lib/stock';

interface StockBadgeProps {
  stock: BookStockInfo;
  compact?: boolean;
  className?: string;
}

/**
 * Accessible stock status pill with icon + tabular copy count so availability
 * never relies exclusively on color.
 */
export const StockBadge: React.FC<StockBadgeProps> = ({
  stock,
  compact = false,
  className = '',
}) => {
  const paddingClass = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10.5px] sm:text-[11px]';

  if (stock.isOutOfStock) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-surface-container-high font-semibold text-on-surface-variant tabular-nums whitespace-nowrap ${paddingClass} ${className}`.trim()}
      >
        <Slash className="h-2.5 w-2.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span>Habis · 0/{stock.total}</span>
      </span>
    );
  }

  if (stock.borrowed > 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-secondary-container font-semibold text-on-secondary-container tabular-nums whitespace-nowrap ${paddingClass} ${className}`.trim()}
      >
        <Clock3 className="h-2.5 w-2.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Sisa {stock.available}/{stock.total}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-primary-container font-semibold text-on-primary-container tabular-nums whitespace-nowrap ${paddingClass} ${className}`.trim()}
    >
      <BookCheck className="h-2.5 w-2.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>Tersedia {stock.available}/{stock.total}</span>
    </span>
  );
};
