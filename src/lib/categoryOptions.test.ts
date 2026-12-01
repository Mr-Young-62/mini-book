import { describe, expect, it } from 'vitest';
import {
  buildCategoryOptions,
  filterCategoryOptions,
  formatCategoryDisplayName,
} from './categoryOptions';

describe('buildCategoryOptions', () => {
  it('deduplicates categories case-insensitively and counts each book once per category', () => {
    const books = [
      {
        categories: [{ name: 'Fiction' }, { name: ' fiction ' }, { name: 'Science' }],
      },
      {
        categories: [{ name: 'FICTION' }, { name: 'History' }],
      },
      {
        categories: [{ name: '   ' }, { name: 'History' }],
      },
    ];

    expect(buildCategoryOptions(books)).toEqual([
      { name: 'Fiction', count: 2 },
      { name: 'History', count: 2 },
      { name: 'Science', count: 1 },
    ]);
  });

  it('sorts options by book count descending then alphabetically', () => {
    const books = [
      { categories: [{ name: 'Teknologi' }, { name: 'Bisnis' }] },
      { categories: [{ name: 'Teknologi' }] },
      { categories: [{ name: 'Arsitektur' }] },
    ];

    expect(buildCategoryOptions(books)).toEqual([
      { name: 'Teknologi', count: 2 },
      { name: 'Arsitektur', count: 1 },
      { name: 'Bisnis', count: 1 },
    ]);
  });
});

describe('filterCategoryOptions', () => {
  const options = [
    { name: 'Fiction', count: 5 },
    { name: 'Science', count: 3 },
    { name: 'History', count: 2 },
  ];

  it('returns all options and includes Semua kategori when query is empty', () => {
    expect(filterCategoryOptions(options, '   ')).toEqual({
      includeAll: true,
      options,
    });
  });

  it('matches category names case-insensitively and preserves Semua kategori when relevant', () => {
    expect(filterCategoryOptions(options, 'sci')).toEqual({
      includeAll: false,
      options: [{ name: 'Science', count: 3 }],
    });

    expect(filterCategoryOptions(options, 'semua')).toEqual({
      includeAll: true,
      options: [],
    });
  });

  it('returns empty options when nothing matches', () => {
    expect(filterCategoryOptions(options, 'astronomi')).toEqual({
      includeAll: false,
      options: [],
    });
  });
});

describe('formatCategoryDisplayName', () => {
  it('converts long all-caps category labels into title case', () => {
    expect(formatCategoryDisplayName('FIKSI INGGRIS / NOVEL')).toBe('Fiksi Inggris / Novel');
  });

  it('preserves normal mixed case and short acronyms', () => {
    expect(formatCategoryDisplayName('Business & Economics')).toBe('Business & Economics');
    expect(formatCategoryDisplayName('IT')).toBe('IT');
    expect(formatCategoryDisplayName('UI')).toBe('UI');
  });

  it('falls back to Umum for blank strings', () => {
    expect(formatCategoryDisplayName('   ')).toBe('Umum');
  });
});
