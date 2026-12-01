import { afterEach, describe, expect, it, vi } from 'vitest';
import { createId } from './id';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('createId', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns RFC 4122 v4 UUIDs', () => {
    expect(createId()).toMatch(UUID_V4);
  });

  it('returns unique ids', () => {
    const ids = new Set(Array.from({ length: 500 }, () => createId()));
    expect(ids.size).toBe(500);
  });

  it('falls back to getRandomValues when randomUUID is unavailable', () => {
    const original = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: original.getRandomValues.bind(original),
    });

    expect(createId()).toMatch(UUID_V4);
  });

  it('still returns a v4 UUID when no Web Crypto API exists', () => {
    vi.stubGlobal('crypto', undefined);

    expect(createId()).toMatch(UUID_V4);
  });
});
