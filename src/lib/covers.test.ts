import { describe, expect, it } from 'vitest';
import { buildCoverObjectPath } from './covers';

describe('buildCoverObjectPath', () => {
  it('stores covers inside the owner folder', () => {
    expect(buildCoverObjectPath('86bbfdd7-7c26-49f0-a43c-cb5ca40c0e16', '9780132350884', 'abc-123')).toBe(
      '86bbfdd7-7c26-49f0-a43c-cb5ca40c0e16/abc-123-9780132350884.jpg',
    );
  });

  it('strips unsafe characters from the isbn and id', () => {
    const path = buildCoverObjectPath('user-1', '978-0-13 235088 4', '../evil/id');
    expect(path).toBe('user-1/evilid-9780132350884.jpg');
  });

  it('never lets a slash escape the owner folder', () => {
    const path = buildCoverObjectPath('../../other-user', '9780132350884', 'x');
    expect(path.startsWith('other-user/')).toBe(true);
    expect(path.includes('..')).toBe(false);
  });

  it('sanitizes the extension and falls back to jpg', () => {
    expect(buildCoverObjectPath('user-1', '9780132350884', 'x', 'PNG')).toBe(
      'user-1/x-9780132350884.png',
    );
    expect(buildCoverObjectPath('user-1', '9780132350884', 'x', '../exe')).toBe(
      'user-1/x-9780132350884.exe',
    );
  });

  it('requires a user id', () => {
    expect(() => buildCoverObjectPath('', '9780132350884', 'x')).toThrow();
    expect(() => buildCoverObjectPath('///', '9780132350884', 'x')).toThrow();
  });
});
