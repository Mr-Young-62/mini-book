export interface CategoryOption {
  name: string;
  count: number;
}

/**
 * Builds deduplicated, book-count-sorted category filter options.
 * Preserves the first encountered casing while matching names case-insensitively.
 */
export function buildCategoryOptions(
  books: ReadonlyArray<{ categories: ReadonlyArray<{ name: string }> }>,
): CategoryOption[] {
  const counts = new Map<string, CategoryOption>();

  for (const book of books) {
    const seenInBook = new Set<string>();
    for (const category of book.categories) {
      const trimmed = category.name.trim();
      if (!trimmed) continue;

      const key = trimmed.toLowerCase();
      if (seenInBook.has(key)) continue;
      seenInBook.add(key);

      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { name: trimmed, count: 1 });
      }
    }
  }

  return Array.from(counts.values()).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }),
  );
}

/**
 * Filters category options and determines whether "Semua kategori" matches the query.
 */
export function filterCategoryOptions(
  options: readonly CategoryOption[],
  query: string,
): { includeAll: boolean; options: CategoryOption[] } {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return {
      includeAll: true,
      options: [...options],
    };
  }

  return {
    includeAll: 'semua kategori'.includes(normalized),
    options: options.filter((opt) => opt.name.toLowerCase().includes(normalized)),
  };
}
