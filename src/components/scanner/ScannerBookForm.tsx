import React from 'react';
import { Check, CheckCircle2, ImagePlus, Plus, RefreshCw } from 'lucide-react';
import { formatIsbn } from '../../services/isbnValidator';
import { normalizeStockCount } from '../../lib/stock';
import type { Book, ScannedBookMetadata } from '../../types/library';
import { BookCard } from '../BookCard';

interface ScannerBookFormProps {
  metadata: ScannedBookMetadata;
  existingBook: Book | null;
  existingCategories: readonly string[];
  justDetected: boolean;
  isProcessing: boolean;
  saveButtonState: 'idle' | 'saving' | 'saved';
  coverError: string;
  coverInputRef: React.RefObject<HTMLInputElement | null>;
  onChangeMetadata: (next: ScannedBookMetadata) => void;
  onSelectCover: (file?: File) => void;
  onCancel: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

function getSourceBadgeLabel(source: string): string {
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
}

export const ScannerBookForm: React.FC<ScannerBookFormProps> = ({
  metadata,
  existingBook,
  existingCategories,
  justDetected,
  isProcessing,
  saveButtonState,
  coverError,
  coverInputRef,
  onChangeMetadata,
  onSelectCover,
  onCancel,
  onSubmit,
}) => (
  <form
    onSubmit={onSubmit}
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
            onSelectCover(event.target.files?.[0]);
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
          onChange={(e) => onChangeMetadata({ ...metadata, title: e.target.value })}
          className="w-full font-book text-[16px] font-semibold leading-snug text-on-surface px-3 py-1.5 rounded-[10px] bg-surface-container/75 border border-outline-variant/65 focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/20 focus:outline-none transition-colors placeholder-on-surface-variant"
          placeholder="Ketik judul buku..."
          required
        />
        <input
          type="text"
          aria-label="Subjudul buku (opsional)"
          value={metadata.subtitle || ''}
          onChange={(e) =>
            onChangeMetadata({ ...metadata, subtitle: e.target.value || undefined })
          }
          className="w-full text-xs text-on-surface-subtle px-3 py-1.5 rounded-[10px] bg-surface-container/60 border border-outline-variant/55 focus:bg-surface-container-high focus:border-secondary/60 focus:ring-2 focus:ring-secondary/20 focus:outline-none transition-colors placeholder-on-surface-variant"
          placeholder="Subjudul (opsional)"
        />
        <input
          type="text"
          aria-label="Penulis buku (pisahkan dengan koma)"
          value={metadata.authors.join(', ')}
          onChange={(e) =>
            onChangeMetadata({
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
          onChange={(e) => onChangeMetadata({ ...metadata, publisher: e.target.value })}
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
            onChangeMetadata({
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
            onChangeMetadata({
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
          onChange={(e) => onChangeMetadata({ ...metadata, categories: [e.target.value] })}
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
                  onClick={() => onChangeMetadata({ ...metadata, categories: [catName] })}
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
            onChangeMetadata({ ...metadata, language: e.target.value || undefined })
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
            onChangeMetadata({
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
          onChangeMetadata({ ...metadata, description: e.target.value || undefined })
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
        onClick={onCancel}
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
);
