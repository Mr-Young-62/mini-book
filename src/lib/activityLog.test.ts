import { describe, expect, it } from 'vitest';
import { formatActivityDescription } from './activityLog';

describe('formatActivityDescription', () => {
  it('resolves raw English UUID archive/restore messages to book titles', () => {
    const titles = new Map([['2adde8a4-e9e8-4e5d-a172-dec67fe63c0f', 'Dune']]);

    expect(
      formatActivityDescription(
        'Restored archived book record 2adde8a4-e9e8-4e5d-a172-dec67fe63c0f',
        titles,
      ),
    ).toBe('Memulihkan buku “Dune” dari arsip.');

    expect(
      formatActivityDescription(
        'Archived book record 2adde8a4-e9e8-4e5d-a172-dec67fe63c0f',
        titles,
      ),
    ).toBe('Mengarsipkan buku “Dune” dari katalog aktif.');
  });

  it('falls back cleanly when the referenced book title is unavailable', () => {
    expect(
      formatActivityDescription(
        'Restored archived book record 2adde8a4-e9e8-4e5d-a172-dec67fe63c0f',
      ),
    ).toBe('Memulihkan buku dari arsip.');

    expect(
      formatActivityDescription(
        'Updated book record 2adde8a4-e9e8-4e5d-a172-dec67fe63c0f',
      ),
    ).toBe('Memperbarui data buku.');
  });

  it('formats inline ISO dates inside Indonesian loan descriptions', () => {
    const result = formatActivityDescription(
      'kikil meminjam "Black Showman" hingga 2026-12-06',
    );
    expect(result).toContain('kikil meminjam "Black Showman" hingga ');
    expect(result).not.toContain('2026-12-06');
    expect(result).toContain('2026');
  });
});
