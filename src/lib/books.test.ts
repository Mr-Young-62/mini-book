import { describe, expect, it } from 'vitest';
import { formatAuthorList } from './books';

describe('formatAuthorList', () => {
  it('joins multiple valid author names', () => {
    expect(
      formatAuthorList([{ name: 'Andrea Hirata' }, { name: 'Dewi Lestari' }]),
    ).toBe('Andrea Hirata, Dewi Lestari');
  });

  it('filters empty and unknown placeholder authors', () => {
    expect(
      formatAuthorList([
        { name: '   ' },
        { name: 'Unknown Author' },
        { name: 'unknown' },
        { name: 'Tere Liye' },
      ]),
    ).toBe('Tere Liye');
  });

  it('returns fallback when no valid authors exist', () => {
    expect(formatAuthorList([])).toBe('Penulis belum dicatat');
    expect(formatAuthorList([{ name: 'Unknown' }])).toBe('Penulis belum dicatat');
  });
});
