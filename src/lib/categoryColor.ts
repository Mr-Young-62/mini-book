export interface CategorySwatch {
  tileBg: string;
  badgeBg: string;
  barBg: string;
  trackBg: string;
  fg: string;
  dotBg: string;
}

export const CATEGORY_SWATCHES: readonly CategorySwatch[] = [
  {
    tileBg: 'bg-primary-container group-hover:bg-primary-container-hover',
    badgeBg: 'bg-primary-container',
    barBg: 'bg-primary',
    trackBg: 'bg-primary-container/60',
    fg: 'text-on-primary-container',
    dotBg: 'bg-primary',
  },
  {
    tileBg: 'bg-secondary-container group-hover:bg-secondary-container-hover',
    badgeBg: 'bg-secondary-container',
    barBg: 'bg-secondary',
    trackBg: 'bg-secondary-container/70',
    fg: 'text-on-secondary-container',
    dotBg: 'bg-secondary',
  },
  {
    tileBg: 'bg-tertiary-container group-hover:bg-tertiary-container-hover',
    badgeBg: 'bg-tertiary-container',
    barBg: 'bg-tertiary',
    trackBg: 'bg-tertiary-container/70',
    fg: 'text-on-tertiary-container',
    dotBg: 'bg-tertiary',
  },
  {
    tileBg: 'bg-sky-container group-hover:bg-sky-container-hover',
    badgeBg: 'bg-sky-container',
    barBg: 'bg-sky',
    trackBg: 'bg-sky-container/70',
    fg: 'text-on-sky-container',
    dotBg: 'bg-sky',
  },
  {
    tileBg: 'bg-peach-container group-hover:bg-peach-container-hover',
    badgeBg: 'bg-peach-container',
    barBg: 'bg-peach',
    trackBg: 'bg-peach-container/70',
    fg: 'text-on-peach-container',
    dotBg: 'bg-peach',
  },
] as const;

export const getCategorySwatchByIndex = (index: number): CategorySwatch => {
  const safeIndex = Math.abs(Math.trunc(index)) % CATEGORY_SWATCHES.length;
  return CATEGORY_SWATCHES[safeIndex];
};

export const getCategorySwatch = (name: string): CategorySwatch => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return CATEGORY_SWATCHES[hash % CATEGORY_SWATCHES.length];
};
