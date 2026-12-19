import { createId } from './id';
import { normalizeLoanRecord } from './loans';
import { normalizeStockCount } from './stock';
import type {
  Author,
  Book,
  Category,
  LibrarySettings,
  LoanRecord,
  Publisher,
} from '../types/library';

export const LOCAL_BACKUP_SCHEMA_VERSION = 1;
export const MAX_LOCAL_BACKUP_BYTES = 10 * 1024 * 1024;

export const LOCAL_DATA_KEYS = {
  books: 'readowl_data_books',
  loans: 'readowl_data_loans',
  logs: 'readowl_data_logs',
  settings: 'readowl_data_settings',
  stockOverrides: 'readowl_book_stock_overrides',
} as const;

export interface LocalBackupData {
  schemaVersion: number;
  exportedAt: string;
  app: 'MeelieFont';
  library_info: LibrarySettings['library_info'];
  books: Book[];
  loans: LoanRecord[];
}

export interface LocalStorageSummary {
  bookCount: number;
  loanCount: number;
  approxBytes: number;
}

export type ParseBackupResult =
  | { ok: true; data: LocalBackupData }
  | { ok: false; error: string };

const DEFAULT_LIBRARY_INFO: LibrarySettings['library_info'] = {
  name: 'Perpustakaan MeelieFont',
  code: 'RDW-01',
  address: '',
  phone: '',
  email: '',
  currency: 'IDR',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

function sanitizeCoverUrl(value: unknown): string | undefined {
  const raw = asOptionalString(value);
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeAuthor(raw: unknown): Author | null {
  if (!isPlainObject(raw)) return null;
  const name = asOptionalString(raw.name);
  if (!name) return null;
  return {
    id: asOptionalString(raw.id) ?? createId(),
    name: name.trim(),
  };
}

function sanitizeCategory(raw: unknown): Category | null {
  if (!isPlainObject(raw)) return null;
  const name = asOptionalString(raw.name);
  if (!name) return null;
  const description = asOptionalString(raw.description);
  return {
    id: asOptionalString(raw.id) ?? createId(),
    name: name.trim(),
    ...(description ? { description } : {}),
  };
}

function sanitizePublisher(raw: unknown): Publisher | undefined {
  if (!isPlainObject(raw)) return undefined;
  const name = asOptionalString(raw.name);
  if (!name) return undefined;
  return {
    id: asOptionalString(raw.id) ?? createId(),
    name: name.trim(),
  };
}

function sanitizeBook(raw: unknown): Book | null {
  if (!isPlainObject(raw)) return null;
  const id = asOptionalString(raw.id);
  const title = asOptionalString(raw.title);
  if (!id || !title) return null;

  const rawAuthors = Array.isArray(raw.authors) ? raw.authors : [];
  const rawCategories = Array.isArray(raw.categories) ? raw.categories : [];
  const authors = rawAuthors
    .map(sanitizeAuthor)
    .filter((entry): entry is Author => entry !== null);
  const categories = rawCategories
    .map(sanitizeCategory)
    .filter((entry): entry is Category => entry !== null);
  const publisher = sanitizePublisher(raw.publisher);

  const sanitized: Book = {
    id: id.trim(),
    isbn_13: asString(raw.isbn_13).trim(),
    title: title.trim(),
    stock_count: normalizeStockCount(asOptionalNumber(raw.stock_count)),
    created_at: asOptionalString(raw.created_at) ?? new Date().toISOString(),
    authors,
    categories,
  };

  const isbn10 = asOptionalString(raw.isbn_10);
  if (isbn10) sanitized.isbn_10 = isbn10.trim();
  const subtitle = asOptionalString(raw.subtitle);
  if (subtitle) sanitized.subtitle = subtitle;
  const description = asOptionalString(raw.description);
  if (description) sanitized.description = description;
  const publicationYear = asOptionalNumber(raw.publication_year);
  if (publicationYear !== undefined) sanitized.publication_year = Math.trunc(publicationYear);
  const language = asOptionalString(raw.language);
  if (language) sanitized.language = language;
  const pageCount = asOptionalNumber(raw.page_count);
  if (pageCount !== undefined && pageCount > 0) sanitized.page_count = Math.trunc(pageCount);
  const publisherId = asOptionalString(raw.publisher_id);
  if (publisherId) sanitized.publisher_id = publisherId;
  if (publisher) sanitized.publisher = publisher;
  const coverUrl = sanitizeCoverUrl(raw.cover_url);
  if (coverUrl) sanitized.cover_url = coverUrl;
  const metadataSource = asOptionalString(raw.metadata_source);
  if (metadataSource) sanitized.metadata_source = metadataSource;
  const metadataRetrievedAt = asOptionalString(raw.metadata_retrieved_at);
  if (metadataRetrievedAt) sanitized.metadata_retrieved_at = metadataRetrievedAt;
  const deletedAt = asOptionalString(raw.deleted_at);
  if (deletedAt) sanitized.deleted_at = deletedAt;
  const updatedAt = asOptionalString(raw.updated_at);
  if (updatedAt) sanitized.updated_at = updatedAt;

  return sanitized;
}

function sanitizeLoan(raw: unknown): LoanRecord | null {
  if (!isPlainObject(raw)) return null;
  const itemName = asOptionalString(raw.item_name);
  const borrowerName = asOptionalString(raw.borrower_name);
  if (!itemName || !borrowerName) return null;

  return normalizeLoanRecord({
    id: asOptionalString(raw.id) ?? createId(),
    book_id: asOptionalString(raw.book_id),
    item_name: itemName.trim(),
    borrower_name: borrowerName.trim(),
    borrowed_at: asOptionalString(raw.borrowed_at),
    due_date: asOptionalString(raw.due_date),
    returned_at: asOptionalString(raw.returned_at),
    notes: asOptionalString(raw.notes),
    created_at: asOptionalString(raw.created_at),
    updated_at: asOptionalString(raw.updated_at),
  });
}

function sanitizeLibraryInfo(raw: unknown): LibrarySettings['library_info'] {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_LIBRARY_INFO };
  }
  return {
    name: asOptionalString(raw.name)?.trim() ?? DEFAULT_LIBRARY_INFO.name,
    code: asOptionalString(raw.code)?.trim() ?? DEFAULT_LIBRARY_INFO.code,
    address: asString(raw.address, DEFAULT_LIBRARY_INFO.address),
    phone: asString(raw.phone, DEFAULT_LIBRARY_INFO.phone),
    email: asString(raw.email, DEFAULT_LIBRARY_INFO.email),
    currency: asOptionalString(raw.currency)?.trim() ?? DEFAULT_LIBRARY_INFO.currency,
  };
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

function safeGetItem(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getLocalStorageSummary(): LocalStorageSummary {
  const keys = Object.values(LOCAL_DATA_KEYS);
  let approxBytes = 0;
  for (const key of keys) {
    const raw = safeGetItem(key);
    if (raw) {
      approxBytes += utf8ByteLength(raw);
    }
  }

  let bookCount = 0;
  const rawBooks = safeGetItem(LOCAL_DATA_KEYS.books);
  if (rawBooks) {
    try {
      const parsed = JSON.parse(rawBooks);
      if (Array.isArray(parsed)) {
        bookCount = parsed.filter((item) => isPlainObject(item) && !item.deleted_at).length;
      }
    } catch {
      bookCount = 0;
    }
  }

  let loanCount = 0;
  const rawLoans = safeGetItem(LOCAL_DATA_KEYS.loans);
  if (rawLoans) {
    try {
      const parsed = JSON.parse(rawLoans);
      if (Array.isArray(parsed)) {
        loanCount = parsed.length;
      }
    } catch {
      loanCount = 0;
    }
  }

  return { bookCount, loanCount, approxBytes };
}

/**
 * Builds a clean, device-portable JSON backup payload without credentials or tokens.
 */
export function buildLocalBackupPayload(input: {
  books: Book[];
  loans: LoanRecord[];
  settings: LibrarySettings;
}): LocalBackupData {
  const cleanBooks = input.books
    .map((book) => sanitizeBook(book))
    .filter((book): book is Book => book !== null);
  const cleanLoans = input.loans
    .map((loan) => sanitizeLoan(loan))
    .filter((loan): loan is LoanRecord => loan !== null);

  return {
    schemaVersion: LOCAL_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'MeelieFont',
    library_info: sanitizeLibraryInfo(input.settings?.library_info),
    books: cleanBooks,
    loans: cleanLoans,
  };
}

export function parseAndValidateLocalBackup(rawJson: string): ParseBackupResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: 'Berkas JSON kosong.' };
  }

  if (utf8ByteLength(trimmed) > MAX_LOCAL_BACKUP_BYTES) {
    return {
      ok: false,
      error: 'Ukuran berkas melebihi batas aman 10 MB.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Format berkas bukan JSON yang valid.',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      error: 'Struktur cadangan JSON harus berupa objek.',
    };
  }

  if (
    parsed.schemaVersion !== undefined &&
    parsed.schemaVersion !== LOCAL_BACKUP_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error: `Versi skema cadangan (${String(parsed.schemaVersion)}) tidak didukung.`,
    };
  }

  if (!Array.isArray(parsed.books) || !Array.isArray(parsed.loans)) {
    return {
      ok: false,
      error: 'Cadangan JSON harus memuat daftar "books" dan "loans".',
    };
  }

  const books: Book[] = [];
  for (const item of parsed.books) {
    const sanitized = sanitizeBook(item);
    if (sanitized) books.push(sanitized);
  }

  const loans: LoanRecord[] = [];
  for (const item of parsed.loans) {
    const sanitized = sanitizeLoan(item);
    if (sanitized) loans.push(sanitized);
  }

  return {
    ok: true,
    data: {
      schemaVersion: LOCAL_BACKUP_SCHEMA_VERSION,
      exportedAt: asOptionalString(parsed.exportedAt) ?? new Date().toISOString(),
      app: 'MeelieFont',
      library_info: sanitizeLibraryInfo(parsed.library_info),
      books,
      loans,
    },
  };
}

export function applyLocalBackupToDevice(data: LocalBackupData): void {
  if (typeof localStorage === 'undefined') {
    throw new Error('Penyimpanan lokal tidak tersedia di perangkat ini.');
  }

  const snapshot = {
    books: localStorage.getItem(LOCAL_DATA_KEYS.books),
    loans: localStorage.getItem(LOCAL_DATA_KEYS.loans),
    settings: localStorage.getItem(LOCAL_DATA_KEYS.settings),
    stockOverrides: localStorage.getItem(LOCAL_DATA_KEYS.stockOverrides),
  };

  try {
    localStorage.setItem(LOCAL_DATA_KEYS.books, JSON.stringify(data.books));
    localStorage.setItem(LOCAL_DATA_KEYS.loans, JSON.stringify(data.loans));
    localStorage.setItem(
      LOCAL_DATA_KEYS.settings,
      JSON.stringify({ library_info: data.library_info }),
    );
    localStorage.removeItem(LOCAL_DATA_KEYS.stockOverrides);
  } catch (error) {
    const restoreKey = (key: string, prev: string | null) => {
      if (prev === null) localStorage.removeItem(key);
      else localStorage.setItem(key, prev);
    };
    try {
      restoreKey(LOCAL_DATA_KEYS.books, snapshot.books);
      restoreKey(LOCAL_DATA_KEYS.loans, snapshot.loans);
      restoreKey(LOCAL_DATA_KEYS.settings, snapshot.settings);
      restoreKey(LOCAL_DATA_KEYS.stockOverrides, snapshot.stockOverrides);
    } catch {
      /* best-effort rollback */
    }
    throw error;
  }
}

/**
 * Clears cached library JSON on this device without removing Supabase URL/key config.
 */
export function clearLocalDeviceData(): void {
  if (typeof localStorage === 'undefined') return;
  for (const key of Object.values(LOCAL_DATA_KEYS)) {
    localStorage.removeItem(key);
  }
}
