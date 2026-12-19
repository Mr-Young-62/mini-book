import type { Book } from '../types/library';

/**
 * Formats a book's author array into a human-readable string, ignoring placeholder values.
 */
export function formatAuthorList(
  authors?: ReadonlyArray<Pick<Book['authors'][number], 'name'>>,
  fallback = 'Penulis belum dicatat',
): string {
  const clean = (authors ?? [])
    .map((author) => author.name.trim())
    .filter((name) => {
      const lower = name.toLowerCase();
      return Boolean(name) && lower !== 'unknown author' && lower !== 'unknown';
    });
  return clean.length > 0 ? clean.join(', ') : fallback;
}
