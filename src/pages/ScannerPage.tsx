import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Plus,
  Check,
  BookMarked,
  WifiOff,
  ImagePlus,
  Settings,
} from 'lucide-react';
import { BarcodeScanner } from '../components/scanner/BarcodeScanner';
import { fetchBookMetadataByIsbn, MetadataErrorType } from '../services/metadataService';
import { cleanIsbn, isValidIsbn, formatIsbn } from '../services/isbnValidator';
import { LibraryService } from '../services/libraryService';
import { ScannedBookMetadata, Book } from '../types/library';
import type { ResolvedCode } from '../services/codeResolver';
import { formatAddedAt } from '../lib/datetime';
import { buildCategoryOptions } from '../lib/categoryOptions';
import { normalizeStockCount } from '../lib/stock';
import { isSupabaseConfigured } from '../lib/supabase';
import { BookCard } from '../components/BookCard';
import { Skeleton } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import { ScannerPreviewEmptyIllustration } from '../components/LibraryIllustrations';

interface ScannerPageProps {
  onBookCataloged: (bookId: string) => void;
  onNavigateToBookshelf: () => void;
  onOpenSettings?: () => void;
}

async function prepareBookCover(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih berkas gambar untuk sampul buku.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Ukuran foto maksimal 12 MB.');
  }

    const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('Foto tidak dapat diproses (dimensi nol).');
    }

    const maxDimension = 1200;
    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Foto tidak dapat diproses di perangkat ini.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error('Foto gagal dikompres.')),
        'image/jpeg',
        0.82,
      );
    });

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Foto gagal dibaca.'));
      reader.onerror = () => reject(new Error('Foto gagal dibaca.'));
      reader.readAsDataURL(compressed);
    });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export const ScannerPage: React.FC<ScannerPageProps> = ({
  onBookCataloged,
  onOpenSettings,
}) => {
  const { notify } = useToast();
  const [isbnInput, setIsbnInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<{
    type: MetadataErrorType | 'general';
    message: string;
  } | null>(null);
  const [metadata, setMetadata] = useState<ScannedBookMetadata | null>(null);
  const [existingBook, setExistingBook] = useState<Book | null>(null);
  const [coverError, setCoverError] = useState('');
  const [justDetected, setJustDetected] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const topStatusRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [savedBook, setSavedBook] = useState<Book | null>(null);
  const [saveButtonState, setSaveButtonState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [existingCategories, setExistingCategories] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void LibraryService.getAllBooks()
      .then((books) => {
        if (!active) return;
        const suggestions = buildCategoryOptions(books)
          .map((opt) => opt.name)
          .filter((name) => name !== 'Koleksi Umum')
          .slice(0, 12);
        setExistingCategories(suggestions);
      })
      .catch(() => {
        /* abaikan bila katalog belum siap */
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!metadata) {
      setJustDetected(false);
      return;
    }
    setJustDetected(true);
    const frameId = requestAnimationFrame(() => {
      previewRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: window.innerWidth < 1024 ? 'start' : 'nearest',
      });
    });
    const timer = window.setTimeout(() => {
      setJustDetected(false);
    }, 1600);
    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(timer);
    };
  }, [metadata]);

  useEffect(() => {
    if (!savedBook) return;
    topStatusRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [savedBook]);

  const sampleIsbns = import.meta.env.DEV
    ? [
        { title: 'Clean Code', isbn: '9780132350884' },
        { title: 'Dune', isbn: '9780441013593' },
        { title: 'The Hobbit', isbn: '9780547928227' },
        { title: 'Atomic Habits', isbn: '9780735211292' },
        { title: 'Sapiens', isbn: '9780062316097' },
        { title: 'Design Patterns', isbn: '9780201633610' },
      ]
    : [];

  const handleIsbnLookup = async (isbnToLookup: string) => {
    setLookupStatus(null);
    setSavedBook(null);
    setExistingBook(null);
    setMetadata(null);

    const cleaned = cleanIsbn(isbnToLookup);
    if (!isValidIsbn(cleaned)) {
      const msg = `“${isbnToLookup}” bukan checksum atau format ISBN yang valid. Pastikan 10 atau 13 digit angka tertera dengan benar.`;
      setLookupStatus({
        type: 'invalid_isbn',
        message: msg,
      });
      notify({
        tone: 'warning',
        title: 'ISBN belum terbaca valid',
        description: 'Periksa kembali 10 atau 13 digit kode ISBN di sampul belakang.',
      });
      return;
    }

    setIsProcessing(true);
    try {
      let alreadyInCatalog: Book | null = null;
      try {
        alreadyInCatalog = await LibraryService.getBookByIsbn(cleaned);
      } catch (error) {
        console.warn('Could not check the local catalog before metadata lookup:', error);
      }

      if (alreadyInCatalog) {
        const currentStock = normalizeStockCount(alreadyInCatalog.stock_count);
        setExistingBook(alreadyInCatalog);
        setMetadata({
          title: alreadyInCatalog.title,
          subtitle: alreadyInCatalog.subtitle,
          authors: alreadyInCatalog.authors.map((author) => author.name),
          publisher: alreadyInCatalog.publisher?.name,
          publicationYear: alreadyInCatalog.publication_year,
          isbn10: alreadyInCatalog.isbn_10,
          isbn13: alreadyInCatalog.isbn_13,
          description: alreadyInCatalog.description,
          language: alreadyInCatalog.language,
          pageCount: alreadyInCatalog.page_count,
          stockCount: currentStock + 1,
          coverUrl: alreadyInCatalog.cover_url,
          categories: alreadyInCatalog.categories.map((category) => category.name),
          source: 'local_database',
        });
        notify({
          tone: 'success',
          title: 'Buku ditemukan di katalog',
          description: `“${alreadyInCatalog.title}” (${currentStock} eksemplar). Simpan untuk menambah stok atau memperbarui data.`,
        });
        return;
      }

      const res = await fetchBookMetadataByIsbn(cleaned);
      if (res.metadata) {
        setMetadata({
          ...res.metadata,
          stockCount: normalizeStockCount(res.metadata.stockCount),
        });
        if (res.success && res.metadata.title.trim()) {
          notify({
            tone: 'success',
            title: 'Buku terdeteksi',
            description: `“${res.metadata.title}” siap diperiksa dan disimpan ke rak.`,
          });
        } else if (res.error) {
          setLookupStatus({
            type: res.errorType || 'general',
            message: res.error,
          });
          notify({
            tone: 'warning',
            title: 'Metadata belum ditemukan',
            description: res.error,
          });
        }
        // Pengecekan ulang katalog setelah lookup metadata, karena buku mungkin
        // baru saja ditambahkan oleh pengguna lain selama lookup berjalan.
        try {
          const freshBook = await LibraryService.getBookByIsbn(cleaned);
          if (freshBook) setExistingBook(freshBook);
        } catch {
          /* abaikan jika katalog lokal tidak tersedia atau terjadi kendala jaringan */
        }
      } else {
        const errMessage = res.error || 'Gagal mengambil metadata buku.';
        setLookupStatus({
          type: res.errorType || 'general',
          message: errMessage,
        });
        notify({
          tone: 'warning',
          title: 'Pencarian ISBN butuh perhatian',
          description: errMessage,
        });
      }
    } catch (err: any) {
      const errMessage = err.message || 'Terjadi kendala saat menghubungi server metadata.';
      setLookupStatus({
        type: 'general',
        message: errMessage,
      });
      notify({
        tone: 'error',
        title: 'Gagal mencari buku',
        description: errMessage,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResolvedScan = async (result: ResolvedCode) => {
    if (result.kind === 'isbn') {
      setIsbnInput(result.isbn13);
      await handleIsbnLookup(result.isbn13);
      return;
    }

    if (result.kind === 'invalid_isbn') {
      setIsbnInput(result.digits);
      setLookupStatus({
        type: 'invalid_isbn',
        message: `Kode ${result.digits} terdeteksi sebagai ISBN, tetapi checksum salah. Kode mentah berhasil dibaca dan disimpan untuk pengecekan manual.`,
      });
      return;
    }

    setLookupStatus({
      type: 'general',
      message: `Kode berhasil dibaca: “${result.raw}”. Kode ini bukan ISBN yang dikenal. Anda dapat mencoba pindai ulang atau memasukkan data manual.`,
    });
  };

  const handleCoverSelection = async (file?: File) => {
    if (!file || !metadata) return;
    setCoverError('');
    try {
      const coverUrl = await prepareBookCover(file);
      setMetadata((current) => current
        ? { ...current, coverUrl, alternateCoverUrl: undefined }
        : current);
    } catch (error) {
      setCoverError(error instanceof Error ? error.message : 'Foto sampul gagal diproses.');
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!metadata || !metadata.title || saveButtonState !== 'idle') return;

    const isUpdate = Boolean(existingBook);
    setIsProcessing(true);
    setSaveButtonState('saving');
    try {
      const result = await LibraryService.addBook(metadata);
      const savedStock = normalizeStockCount(result.book.stock_count);

      setSaveButtonState('saved');
      notify({
        tone: 'success',
        title: isUpdate ? 'Stok & data buku diperbarui!' : 'Buku tersimpan ke rak!',
        description: `“${result.book.title}” (${savedStock} eksemplar) sudah tercatat di katalog.`,
        actionLabel: 'Lihat Rak',
        onAction: () => onBookCataloged(result.book.id),
      });

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const holdMs = prefersReducedMotion ? 160 : 720;

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        setSavedBook(result.book);
        setMetadata(null);
        setExistingBook(null);
        setIsbnInput('');
        setLookupStatus(null);
        setSaveButtonState('idle');
        setIsProcessing(false);
      }, holdMs);
    } catch (err: any) {
      setLookupStatus({
        type: 'general',
        message: `Kendala saat menyimpan buku: ${err.message}`,
      });
      notify({
        tone: 'error',
        title: 'Gagal menyimpan buku',
        description: err.message || 'Periksa kembali isian buku lalu coba lagi.',
      });
      setSaveButtonState('idle');
      setIsProcessing(false);
    }
  };

  const handleScanAnother = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setSaveButtonState('idle');
    setSavedBook(null);
    setMetadata(null);
    setLookupStatus(null);
    setIsbnInput('');
  };

  const getSourceBadgeLabel = (source: string) => {
    switch (source) {
      case 'merged':
        return 'Gabungan Sumber';
      case 'open_library':
        return 'Open Library';
      case 'google_books':
        return 'Google Books';
      case 'jakarta_library':
        return 'Perpustakaan Jakarta';
      case 'local_database':
        return 'Basis Data Lokal';
      case 'manual':
        return 'Data Manual';
      default:
        return source.replace('_', ' ');
    }
  };

  return (
    <div className="space-y-6 sm:space-y-7 pb-8">
      <div>
        <h1 className="page-title">
          Pindai <span className="acronym">ISBN</span>
        </h1>
        <p className="mt-1.5 max-w-2xl text-[13px] sm:text-[15px] leading-[1.55] text-on-surface-variant">
          Arahkan kamera ke barcode di sampul belakang buku, atau ketik nomor <span className="acronym">ISBN</span> secara manual.
        </p>
      </div>

      {savedBook && (
        <div
          ref={topStatusRef}
          className="p-4 bg-primary-container rounded-[18px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-on-primary-container surface-reveal"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold">
                “<span className="font-book">{savedBook.title}</span>” berhasil disimpan ke rak.
              </p>
              <p className="text-[12px] sm:text-[13px] font-medium text-on-primary-container/85">
                Tercatat {formatAddedAt(savedBook.created_at)}.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => onBookCataloged(savedBook.id)}
              className="btn-primary-tactile min-h-[48px] px-5 text-xs font-semibold rounded-full"
            >
              Lihat di Rak Buku
            </button>
            <button
              type="button"
              onClick={handleScanAnother}
              className="min-h-[48px] px-5 bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] text-xs font-semibold text-on-surface hover:bg-surface-container-high rounded-full"
            >
              Pindai buku lain
            </button>
          </div>
        </div>
      )}

      {lookupStatus && (
        <div
          className={`p-4 rounded-[18px] flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs surface-reveal ${
            lookupStatus.type === 'invalid_isbn' || lookupStatus.type === 'network_error'
              ? 'bg-warning-container text-on-warning-container'
              : 'bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] text-on-surface'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lookupStatus.type === 'network_error' ? (
              <WifiOff className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            ) : lookupStatus.type === 'not_found' ? (
              <BookMarked className="w-4 h-4 text-primary shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            )}
            <div>
              <p className="text-[15px] font-semibold">
                {lookupStatus.type === 'not_found'
                  ? 'Buku tidak ditemukan di katalog daring'
                  : lookupStatus.type === 'invalid_isbn'
                  ? <>Format <span className="acronym">ISBN</span> tidak sesuai</>
                  : lookupStatus.type === 'rate_limited'
                  ? 'Batas permintaan server tercapai'
                  : lookupStatus.type === 'provider_error'
                  ? 'Layanan metadata tidak tersedia'
                  : 'Info pencarian'}
              </p>
              <p className="mt-0.5 leading-[1.5] text-[13px] font-medium opacity-85">{lookupStatus.message}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isSupabaseConfigured && onOpenSettings && lookupStatus.message.includes('Supabase') && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="btn-primary-tactile inline-flex min-h-[46px] touch-target items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>Buka Pengaturan Koneksi</span>
              </button>
            )}
            {(lookupStatus.type === 'timeout' || lookupStatus.type === 'network_error' || lookupStatus.type === 'rate_limited' || lookupStatus.type === 'provider_error' || lookupStatus.type === 'not_found') && isbnInput && (
              <button
                type="button"
                onClick={() => handleIsbnLookup(isbnInput)}
                className="inline-flex min-h-[46px] touch-target shrink-0 items-center gap-1.5 rounded-full bg-warning px-5 text-xs font-semibold text-on-primary hover:bg-warning-hover"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Coba lagi</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <BarcodeScanner
            onDetected={async (result: ResolvedCode) => {
              await handleResolvedScan(result);
            }}
            onScan={(scanned: string) => {
              setIsbnInput(scanned);
            }}
            isProcessing={isProcessing}
            onResetScan={() => {
              setLookupStatus(null);
            }}
          />

          <div className="bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <label htmlFor="manual-isbn-input" className="text-[15px] font-semibold text-on-surface">
                Input <span className="acronym">ISBN</span> manual
              </label>
              <span className="text-[12px] font-medium text-on-surface-subtle">
                <span className="acronym">EAN-13</span> atau <span className="acronym">ISBN-10</span>
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isbnInput) handleIsbnLookup(isbnInput);
              }}
              className="flex flex-col sm:flex-row sm:items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  id="manual-isbn-input"
                  type="text"
                  value={isbnInput}
                  onChange={(e) => setIsbnInput(e.target.value)}
                  placeholder="Contoh: 9780132350884"
                  className="w-full min-h-[50px] sm:min-h-[52px] px-5 py-2.5 text-[14px] sm:text-[15px] font-mono bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-full text-on-surface placeholder-on-surface-variant"
                />
              </div>

              <button
                type="submit"
                disabled={isProcessing || !isbnInput}
                className="btn-primary-tactile min-h-[50px] sm:min-h-[52px] px-7 disabled:opacity-[0.38] text-[14px] sm:text-[15px] font-semibold rounded-full inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {isProcessing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>Cari buku</span>
              </button>
            </form>

            {/* Quick Test Barcode Buttons (development only) */}
            {import.meta.env.DEV && sampleIsbns.length > 0 && (
              <div className="mt-4 pt-3 border-t border-outline-variant">
                <span className="block text-[11px] font-semibold text-on-surface-variant mb-2">
                  Contoh <span className="acronym">ISBN</span> untuk pengujian lokal (mode pengembangan):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sampleIsbns.map((s) => (
                    <button
                      key={s.isbn}
                      type="button"
                      onClick={() => {
                        setIsbnInput(s.isbn);
                        handleIsbnLookup(s.isbn);
                      }}
                      className="px-3 py-1.5 text-[11px] bg-surface-container hover:bg-surface-container-highest text-on-surface rounded-full transition-colors font-mono touch-target-y"
                    >
                      {s.title} ({s.isbn.slice(-4)})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div ref={previewRef} className="lg:col-span-5 lg:sticky lg:top-6 self-start scroll-mt-6">
          {isProcessing && !metadata ? (
            <div
              role="status"
              aria-label="Mencari data buku"
              className="bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-on-primary-container">
                <RefreshCw className="w-4 h-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                <span>Mencari data buku...</span>
              </div>
              <div className="flex gap-4">
                <Skeleton tone="strong" className="w-20 aspect-[136/223] rounded-[10px] shrink-0" />
                <div className="flex-1 space-y-2.5 py-1">
                  <Skeleton tone="strong" className="h-4 w-4/5 rounded-full" />
                  <Skeleton className="h-3.5 w-3/5 rounded-full" />
                  <Skeleton className="h-3 w-2/5 rounded-full" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <Skeleton className="h-9 rounded-[12px]" />
                <Skeleton className="h-9 rounded-[12px]" />
                <Skeleton className="h-9 rounded-[12px]" />
              </div>
            </div>
          ) : metadata ? (
            <form
              onSubmit={handleSaveBook}
              className={`bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-4 sm:p-5 space-y-3.5 transition-shadow surface-reveal ${
                justDetected ? 'ring-2 ring-primary/35' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
                <div className="flex items-center gap-1.5 text-xs font-bold text-on-primary-container">
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>
                    {metadata.source === 'manual'
                      ? 'Isi data buku manual'
                      : 'Data buku ditemukan'}
                  </span>
                </div>
                <span className="text-[11px] font-medium bg-surface-container px-2.5 py-1 rounded-[10px] text-on-surface-variant">
                  {getSourceBadgeLabel(metadata.source)}
                </span>
              </div>

              {existingBook && (
                <div className="p-3 bg-warning-container rounded-[12px] text-[12px] text-on-warning-container">
                  <strong>“{existingBook.title}”</strong> sudah ada di katalog ({normalizeStockCount(existingBook.stock_count)} eksemplar).
                  Menyimpan akan memperbarui data dan stok menjadi{' '}
                  <strong className="tabular-nums">{normalizeStockCount(metadata.stockCount)}</strong> eksemplar.
                </div>
              )}

              <div className="flex gap-4">
                <div className="w-20 shrink-0 space-y-2">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      void handleCoverSelection(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="group relative block w-20 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    aria-label={metadata.coverUrl ? 'Ganti foto sampul buku' : 'Unggah foto sampul buku'}
                  >
                    <BookCard
                      coverUrl={metadata.coverUrl}
                      alternateCoverUrl={metadata.alternateCoverUrl}
                      title={metadata.title}
                      seed={metadata.isbn13 || metadata.title}
                      size="sm"
                      showRibbon={false}
                      className="w-full"
                    />
                    <span className="mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-full bg-surface-container px-2 py-1 text-[10px] font-semibold text-on-surface group-hover:bg-surface-container-highest">
                      <ImagePlus className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      <span>{metadata.coverUrl ? 'Ganti foto' : 'Tambah foto'}</span>
                    </span>
                  </button>
                  {coverError && (
                    <p className="text-xs leading-tight text-error" role="alert">{coverError}</p>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <input
                    type="text"
                    aria-label="Judul buku"
                    value={metadata.title}
                    onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                    className="w-full font-book text-[16px] font-semibold leading-snug text-on-surface px-3 py-1.5 rounded-[10px] bg-surface-container/75 border border-outline-variant/65 focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/20 focus:outline-none transition-colors placeholder-on-surface-variant"
                    placeholder="Ketik judul buku..."
                    required
                  />
                  <input
                    type="text"
                    aria-label="Subjudul buku (opsional)"
                    value={metadata.subtitle || ''}
                    onChange={(e) =>
                      setMetadata({ ...metadata, subtitle: e.target.value || undefined })
                    }
                    className="w-full text-xs text-on-surface-subtle px-3 py-1.5 rounded-[10px] bg-surface-container/60 border border-outline-variant/55 focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/20 focus:outline-none transition-colors placeholder-on-surface-variant"
                    placeholder="Subjudul (opsional)"
                  />
                  <input
                    type="text"
                    aria-label="Penulis buku (pisahkan dengan koma)"
                    value={metadata.authors.join(', ')}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        authors: e.target.value.split(',').map((s) => s.trim()),
                      })
                    }
                    className="w-full text-[13px] text-on-surface-variant px-3 py-1.5 rounded-[10px] bg-surface-container/60 border border-outline-variant/55 focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/20 focus:outline-none transition-colors placeholder-on-surface-variant"
                    placeholder="Nama penulis (pisahkan koma)"
                  />
                  <div className="pt-0.5 text-[11px] font-mono text-on-surface-variant tabular-nums">
                    <span className="acronym">ISBN</span> {formatIsbn(metadata.isbn13)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pt-1">
                <div>
                  <label htmlFor="scan-publisher" className="block text-xs font-medium text-on-surface-variant mb-1">
                    Penerbit
                  </label>
                  <input
                    id="scan-publisher"
                    type="text"
                    value={metadata.publisher || ''}
                    onChange={(e) => setMetadata({ ...metadata, publisher: e.target.value })}
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs text-on-surface"
                    placeholder="Nama penerbit"
                  />
                </div>
                <div>
                  <label htmlFor="scan-year" className="block text-xs font-medium text-on-surface-variant mb-1">
                    Tahun Terbit
                  </label>
                  <input
                    id="scan-year"
                    type="number"
                    value={metadata.publicationYear || ''}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        publicationYear: parseInt(e.target.value, 10) || undefined,
                      })
                    }
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs tabular-nums text-on-surface"
                    placeholder="2024"
                  />
                </div>
                <div>
                  <label htmlFor="scan-pages" className="block text-xs font-medium text-on-surface-variant mb-1">
                    Halaman
                  </label>
                  <input
                    id="scan-pages"
                    type="number"
                    value={metadata.pageCount || ''}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        pageCount: parseInt(e.target.value, 10) || undefined,
                      })
                    }
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs tabular-nums text-on-surface"
                    placeholder="Halaman"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label htmlFor="scan-category" className="block text-xs font-medium text-on-surface-variant mb-1">
                    Kategori Utama
                  </label>
                  <input
                    id="scan-category"
                    type="text"
                    value={metadata.categories[0] || ''}
                    onChange={(e) => setMetadata({ ...metadata, categories: [e.target.value] })}
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs text-on-surface"
                    placeholder="Contoh: Fiksi"
                  />
                  {existingCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1.5" aria-label="Saran kategori dari rak">
                      {existingCategories.slice(0, 6).map((catName) => {
                        const isActive =
                          (metadata.categories[0] || '').trim().toLowerCase() ===
                          catName.toLowerCase();
                        return (
                          <button
                            key={catName}
                            type="button"
                            onClick={() => setMetadata({ ...metadata, categories: [catName] })}
                            className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                              isActive
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                            }`}
                          >
                            {catName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor="scan-language" className="block text-xs font-medium text-on-surface-variant mb-1">
                    Bahasa
                  </label>
                  <input
                    id="scan-language"
                    type="text"
                    value={metadata.language || ''}
                    onChange={(e) =>
                      setMetadata({ ...metadata, language: e.target.value || undefined })
                    }
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs text-on-surface"
                    placeholder="Contoh: en / id"
                    maxLength={10}
                  />
                </div>
                <div>
                  <label htmlFor="scan-stock" className="block text-xs font-medium text-on-surface-variant mb-1">
                    Jumlah Eksemplar
                  </label>
                  <input
                    id="scan-stock"
                    type="number"
                    min={1}
                    value={metadata.stockCount ?? 1}
                    onChange={(e) =>
                      setMetadata({
                        ...metadata,
                        stockCount: Math.max(1, parseInt(e.target.value, 10) || 1),
                      })
                    }
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs tabular-nums text-on-surface"
                    placeholder="1"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label htmlFor="scan-description" className="block text-xs font-medium text-on-surface-variant mb-1">
                  Sinopsis / Deskripsi
                </label>
                <textarea
                  id="scan-description"
                  value={metadata.description || ''}
                  onChange={(e) =>
                    setMetadata({ ...metadata, description: e.target.value || undefined })
                  }
                  rows={2}
                  className="w-full min-h-[68px] px-3.5 py-2.5 bg-surface-container border border-transparent focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 rounded-[14px] text-xs text-on-surface resize-y max-h-36"
                  placeholder="Ringkasan atau sinopsis buku"
                />
              </div>

              <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isProcessing || saveButtonState !== 'idle'}
                  onClick={() => {
                    if (saveTimerRef.current !== null) {
                      window.clearTimeout(saveTimerRef.current);
                      saveTimerRef.current = null;
                    }
                    setSaveButtonState('idle');
                    setMetadata(null);
                    setLookupStatus(null);
                  }}
                  className="min-h-[48px] px-6 rounded-full bg-surface-container hover:bg-surface-container-highest text-sm font-semibold text-on-surface disabled:opacity-[0.38]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessing || saveButtonState !== 'idle'}
                  data-state={saveButtonState}
                  aria-label={
                    saveButtonState === 'saving'
                      ? 'Menyimpan buku ke rak'
                      : saveButtonState === 'saved'
                      ? 'Buku berhasil disimpan ke rak'
                      : 'Simpan ke rak'
                  }
                  className="btn-hero-marigold btn-save-morph text-sm font-bold shrink-0"
                >
                  <span
                    className="btn-save-layer btn-save-layer--idle"
                    aria-hidden={saveButtonState !== 'idle'}
                  >
                    <Plus className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span>Simpan ke rak</span>
                  </span>
                  <span className="btn-save-layer btn-save-layer--saving" aria-hidden="true">
                    <RefreshCw
                      className={`w-4 h-4 ${saveButtonState === 'saving' ? 'animate-spin' : ''}`}
                      strokeWidth={2}
                    />
                  </span>
                  <span className="btn-save-layer btn-save-layer--saved" aria-hidden="true">
                    <Check className="w-5 h-5" strokeWidth={2.5} />
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[260px] sm:min-h-[280px]">
              <ScannerPreviewEmptyIllustration className="mb-4" />
              <h2 className="text-[16px] sm:text-[18px] font-semibold text-on-surface text-balance mb-1">
                Pratinjau buku
              </h2>
              <p className="text-[13px] sm:text-[14px] text-on-surface-subtle max-w-xs leading-[1.55]">
                Detail buku akan muncul di sini setelah barcode terbaca atau nomor <span className="acronym">ISBN</span> dicari.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
