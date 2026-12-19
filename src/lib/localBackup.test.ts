import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyLocalBackupToDevice,
  buildLocalBackupPayload,
  clearLocalDeviceData,
  getLocalStorageSummary,
  LOCAL_DATA_KEYS,
  MAX_LOCAL_BACKUP_BYTES,
  parseAndValidateLocalBackup,
} from './localBackup';
import type { Book, LibrarySettings, LoanRecord } from '../types/library';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const sampleBook: Book = {
  id: 'book-1',
  owner_id: 'secret-owner-uuid',
  isbn_13: '9780132350884',
  title: 'Clean Code',
  stock_count: 3,
  created_at: '2026-12-01T00:00:00.000Z',
  authors: [{ id: 'a-1', name: 'Robert C. Martin' }],
  categories: [{ id: 'c-1', name: 'Teknologi' }],
};

const sampleLoan: LoanRecord = {
  id: 'loan-1',
  owner_id: 'secret-owner-uuid',
  book_id: 'book-1',
  item_name: 'Clean Code',
  borrower_name: 'Dina',
  borrowed_at: '2026-12-01',
  due_date: '2026-12-08',
  created_at: '2026-12-01T00:00:00.000Z',
};

const sampleSettings: LibrarySettings = {
  library_info: {
    name: 'Perpustakaan Mini',
    code: 'RDW-02',
    address: 'Jl. Melati No. 5',
    phone: '081234',
    email: 'admin@example.com',
    currency: 'IDR',
  },
};

describe('localBackup utilities', () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      writable: true,
      configurable: true,
    });
  });

  it('builds a portable JSON payload without credentials or owner_id leaks', () => {
    const payload = buildLocalBackupPayload({
      books: [sampleBook],
      loans: [sampleLoan],
      settings: sampleSettings,
    });

    expect(payload.schemaVersion).toBe(1);
    expect(payload.app).toBe('MeelieFont');
    expect(payload.library_info).toEqual(sampleSettings.library_info);
    expect(payload.books).toHaveLength(1);
    expect(payload.books[0].owner_id).toBeUndefined();
    expect(payload.loans[0].owner_id).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain('secret-owner-uuid');
  });

  it('validates, sanitizes, and strips unknown keys from imported JSON', () => {
    const malicious = JSON.stringify({
      schemaVersion: 1,
      library_info: { name: 'Pustaka Uji', extraField: 'drop-me' },
      books: [
        {
          id: 'b-1',
          isbn_13: '9780132350884',
          title: 'Clean Architecture',
          stock_count: -4,
          authors: [{ name: 'Uncle Bob' }],
          categories: [{ name: 'Arsitektur' }],
          cover_url: 'https://covers.openlibrary.org/b/isbn/9780134494166-L.jpg',
          unexpected: '<script>',
        },
        { id: '', title: 'Invalid Missing ID' },
      ],
      loans: [
        {
          id: 'l-1',
          item_name: 'Clean Architecture',
          borrower_name: 'Raka',
          borrowed_at: '2026-12-01',
          due_date: '2026-12-05',
          evilProp: true,
        },
      ],
    });

    const parsed = parseAndValidateLocalBackup(malicious);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.data.library_info.name).toBe('Pustaka Uji');
    expect((parsed.data.library_info as Record<string, unknown>).extraField).toBeUndefined();
    expect(parsed.data.books).toHaveLength(1);
    expect(parsed.data.books[0].stock_count).toBe(1);
    expect(parsed.data.books[0].cover_url).toBe('https://covers.openlibrary.org/b/isbn/9780134494166-L.jpg');
    expect((parsed.data.books[0] as unknown as Record<string, unknown>).unexpected).toBeUndefined();
    expect(parsed.data.loans).toHaveLength(1);
    expect((parsed.data.loans[0] as unknown as Record<string, unknown>).evilProp).toBeUndefined();
  });

  it('allows safe https/base64 image cover_url and strips unsafe protocols', () => {
    const safeDataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const raw = JSON.stringify({
      schemaVersion: 1,
      books: [
        { id: 'b-https', title: 'HTTPS Cover', cover_url: 'https://example.com/cover.jpg' },
        { id: 'b-data', title: 'Data Cover', cover_url: safeDataUri },
        { id: 'b-js', title: 'JS Protocol', cover_url: 'javascript:alert(1)' },
        { id: 'b-svg', title: 'SVG Data URI', cover_url: 'data:image/svg+xml;base64,PHN2Zz4=' },
        { id: 'b-http', title: 'HTTP Cover', cover_url: 'http://example.com/cover.jpg' },
        { id: 'b-file', title: 'File Cover', cover_url: 'file:///etc/passwd' },
      ],
      loans: [],
    });

    const parsed = parseAndValidateLocalBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const byId = new Map(parsed.data.books.map((book) => [book.id, book.cover_url]));
    expect(byId.get('b-https')).toBe('https://example.com/cover.jpg');
    expect(byId.get('b-data')).toBe(safeDataUri);
    expect(byId.get('b-js')).toBeUndefined();
    expect(byId.get('b-svg')).toBeUndefined();
    expect(byId.get('b-http')).toBeUndefined();
    expect(byId.get('b-file')).toBeUndefined();
  });

  it('rejects empty, malformed, unsupported schema, or oversized JSON backups', () => {
    expect(parseAndValidateLocalBackup('   ').ok).toBe(false);
    expect(parseAndValidateLocalBackup('{broken').ok).toBe(false);
    expect(parseAndValidateLocalBackup('[]').ok).toBe(false);
    expect(parseAndValidateLocalBackup('{"schemaVersion":99,"books":[],"loans":[]}').ok).toBe(false);
    expect(parseAndValidateLocalBackup('{"books":{},"loans":[]}').ok).toBe(false);

    const oversized = 'x'.repeat(MAX_LOCAL_BACKUP_BYTES + 1);
    expect(parseAndValidateLocalBackup(oversized).ok).toBe(false);
  });

  it('applies, summarizes, and clears device data without touching Supabase config keys', () => {
    localStorage.setItem('readowl_supabase_url', 'https://demo.supabase.co');
    localStorage.setItem('readowl_supabase_key', 'sb_publishable_example_key');

    const payload = buildLocalBackupPayload({
      books: [sampleBook, { ...sampleBook, id: 'book-2', deleted_at: '2026-12-02T00:00:00Z' }],
      loans: [sampleLoan],
      settings: sampleSettings,
    });
    applyLocalBackupToDevice(payload);

    const summary = getLocalStorageSummary();
    expect(summary.bookCount).toBe(1);
    expect(summary.loanCount).toBe(1);
    expect(summary.approxBytes).toBeGreaterThan(0);

    clearLocalDeviceData();
    expect(localStorage.getItem(LOCAL_DATA_KEYS.books)).toBeNull();
    expect(localStorage.getItem(LOCAL_DATA_KEYS.loans)).toBeNull();
    expect(localStorage.getItem(LOCAL_DATA_KEYS.settings)).toBeNull();
    expect(localStorage.getItem('readowl_supabase_url')).toBe('https://demo.supabase.co');
    expect(localStorage.getItem('readowl_supabase_key')).toBe('sb_publishable_example_key');
  });

  it('rolls back device storage atomically when an interrupted write throws mid-restore', () => {
    const previousPayload = buildLocalBackupPayload({
      books: [sampleBook],
      loans: [sampleLoan],
      settings: sampleSettings,
    });
    applyLocalBackupToDevice(previousPayload);

    const backingStore = globalThis.localStorage;
    const originalSetItem = backingStore.setItem.bind(backingStore);
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        get length() {
          return backingStore.length;
        },
        clear: () => backingStore.clear(),
        getItem: (key: string) => backingStore.getItem(key),
        key: (i: number) => backingStore.key(i),
        removeItem: (key: string) => backingStore.removeItem(key),
        setItem: (key: string, value: string) => {
          if (key === LOCAL_DATA_KEYS.loans) {
            throw new Error('QuotaExceededError');
          }
          originalSetItem(key, value);
        },
      },
      writable: true,
      configurable: true,
    });

    const nextPayload = buildLocalBackupPayload({
      books: [{ ...sampleBook, id: 'book-new', title: 'New Book' }],
      loans: [],
      settings: { library_info: { ...sampleSettings.library_info, name: 'Modified Name' } },
    });

    expect(() => applyLocalBackupToDevice(nextPayload)).toThrow('QuotaExceededError');

    const restoredBooks = JSON.parse(backingStore.getItem(LOCAL_DATA_KEYS.books) || '[]');
    expect(restoredBooks).toHaveLength(1);
    expect(restoredBooks[0].title).toBe('Clean Code');
  });
});
