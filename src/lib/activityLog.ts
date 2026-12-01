import { formatShortDateId } from './loans';

const RECORD_PATTERNS: ReadonlyArray<{
  regex: RegExp;
  withTitle: (title: string) => string;
  withoutTitle: string;
}> = [
  {
    regex: /^Restored archived book record\s+([0-9a-f-]{36})$/i,
    withTitle: (title) => `Memulihkan buku “${title}” dari arsip.`,
    withoutTitle: 'Memulihkan buku dari arsip.',
  },
  {
    regex: /^Archived book record\s+([0-9a-f-]{36})$/i,
    withTitle: (title) => `Mengarsipkan buku “${title}” dari katalog aktif.`,
    withoutTitle: 'Mengarsipkan buku dari katalog aktif.',
  },
  {
    regex: /^Added book record\s+([0-9a-f-]{36})$/i,
    withTitle: (title) => `Menambahkan buku “${title}” ke katalog.`,
    withoutTitle: 'Menambahkan buku ke katalog.',
  },
  {
    regex: /^Updated book record\s+([0-9a-f-]{36})$/i,
    withTitle: (title) => `Memperbarui data buku “${title}”.`,
    withoutTitle: 'Memperbarui data buku.',
  },
];

/**
 * Turns raw audit log strings (including English UUID messages and ISO dates)
 * into concise Indonesian copy with resolved book titles when available.
 */
export function formatActivityDescription(
  description: string,
  bookTitleById?: ReadonlyMap<string, string>,
): string {
  const trimmed = description.trim();
  if (!trimmed) return '';

  for (const pattern of RECORD_PATTERNS) {
    const match = trimmed.match(pattern.regex);
    if (match) {
      const bookId = match[1];
      const title = bookTitleById?.get(bookId);
      return title ? pattern.withTitle(title) : pattern.withoutTitle;
    }
  }

  return trimmed.replace(/\b(20\d{2}-\d{2}-\d{2})\b/g, (isoDate) =>
    formatShortDateId(isoDate),
  );
}
