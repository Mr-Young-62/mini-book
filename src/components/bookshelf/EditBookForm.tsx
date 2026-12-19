import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { isValidIsbn, normalizeToIsbn13 } from '../../services/isbnValidator';
import { normalizeStockCount } from '../../lib/stock';
import type { Book, ScannedBookMetadata } from '../../types/library';

interface EditBookFormProps {
  book: Book;
  onSave: (metadata: ScannedBookMetadata) => void;
}

export const EditBookForm: React.FC<EditBookFormProps> = ({ book, onSave }) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    stockCount?: string;
    isbn13?: string;
  }>({});
  const [form, setForm] = useState({
    title: book.title,
    subtitle: book.subtitle ?? '',
    authors: book.authors.map((author) => author.name).join(', '),
    publisher: book.publisher?.name ?? '',
    publicationYear: book.publication_year?.toString() ?? '',
    language: book.language ?? 'en',
    pageCount: book.page_count?.toString() ?? '',
    stockCount: normalizeStockCount(book.stock_count).toString(),
    isbn10: book.isbn_10 ?? '',
    isbn13: book.isbn_13,
    categories: book.categories.map((category) => category.name).join(', '),
    description: book.description ?? '',
    coverUrl: book.cover_url ?? '',
  });

  const setField = (key: keyof typeof form, value: string) => {
    if (key === 'title' || key === 'stockCount' || key === 'isbn13') {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const parsePositiveInt = (value: string): number | undefined => {
    const parsed = Number(value);
    return value.trim() && Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: { title?: string; stockCount?: string; isbn13?: string } = {};
    if (!form.title.trim()) {
      nextErrors.title = 'Judul buku wajib diisi.';
    }
    const parsedStock = parsePositiveInt(form.stockCount);
    if (!parsedStock) {
      nextErrors.stockCount = 'Jumlah eksemplar minimal 1.';
    }
    const isbn13 = normalizeToIsbn13(form.isbn13.trim());
    if (!isValidIsbn(isbn13)) {
      nextErrors.isbn13 = 'ISBN-13 tidak valid. Periksa kembali digit ISBN.';
    }

    if (nextErrors.title || nextErrors.stockCount || nextErrors.isbn13) {
      setFieldErrors(nextErrors);
      if (nextErrors.isbn13) {
        setShowAdvanced(true);
      }
      return;
    }

    setFieldErrors({});
    onSave({
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || undefined,
      authors: form.authors.split(',').map((name) => name.trim()).filter(Boolean),
      publisher: form.publisher.trim() || undefined,
      publicationYear: parsePositiveInt(form.publicationYear),
      language: form.language.trim() || 'en',
      pageCount: parsePositiveInt(form.pageCount),
      stockCount: parsedStock!,
      isbn10: form.isbn10.trim() || undefined,
      isbn13,
      description: form.description.trim() || undefined,
      coverUrl: form.coverUrl.trim() || undefined,
      categories: form.categories.split(',').map((name) => name.trim()).filter(Boolean),
      source: 'manual',
    });
  };

  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-[14px] bg-surface-container border border-transparent text-on-surface focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25';
  const labelClass = 'block text-xs font-medium text-on-surface-variant mb-1';

  return (
    <form id="edit-book-form" onSubmit={submit} className="space-y-3" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="sm:col-span-2">
          <span className={labelClass}>
            Judul <span className="text-error" aria-hidden="true">*</span>
          </span>
          <input
            className={`${inputClass} ${fieldErrors.title ? 'border-error/60 focus:border-error focus:ring-error/20' : ''}`}
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? 'edit-book-title-error' : undefined}
            required
          />
          {fieldErrors.title && (
            <p id="edit-book-title-error" role="alert" className="mt-1 text-xs font-medium text-error">
              {fieldErrors.title}
            </p>
          )}
        </label>

        <label>
          <span className={labelClass}>Penulis (pisahkan dengan koma)</span>
          <input
            className={inputClass}
            value={form.authors}
            onChange={(e) => setField('authors', e.target.value)}
          />
        </label>

        <label>
          <span className={labelClass}>Kategori (pisahkan dengan koma)</span>
          <input
            className={inputClass}
            value={form.categories}
            onChange={(e) => setField('categories', e.target.value)}
          />
        </label>

        <label>
          <span className={labelClass}>
            Jumlah Eksemplar <span className="text-error" aria-hidden="true">*</span>
          </span>
          <input
            type="number"
            min={1}
            className={`${inputClass} tabular-nums ${fieldErrors.stockCount ? 'border-error/60 focus:border-error focus:ring-error/20' : ''}`}
            value={form.stockCount}
            onChange={(e) => setField('stockCount', e.target.value)}
            aria-invalid={Boolean(fieldErrors.stockCount)}
            aria-describedby={fieldErrors.stockCount ? 'edit-book-stock-error' : undefined}
            required
          />
          {fieldErrors.stockCount && (
            <p id="edit-book-stock-error" role="alert" className="mt-1 text-xs font-medium text-error">
              {fieldErrors.stockCount}
            </p>
          )}
        </label>

        <label>
          <span className={labelClass}>Penerbit</span>
          <input
            className={inputClass}
            value={form.publisher}
            onChange={(e) => setField('publisher', e.target.value)}
          />
        </label>
      </div>

      <div className="pt-1">
        <button
          type="button"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
        >
          <ChevronDown
            className={`h-4 w-4 text-on-surface-variant transition-transform duration-200 ${
              showAdvanced ? 'rotate-180' : ''
            }`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>Detail lanjutan (ISBN, sampul, sinopsis)</span>
        </button>

        {showAdvanced && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[16px] bg-surface-container-low p-3 sm:p-4">
            <label className="sm:col-span-2">
              <span className={labelClass}>Subjudul</span>
              <input
                className={inputClass}
                value={form.subtitle}
                onChange={(e) => setField('subtitle', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}><span className="acronym">ISBN-10</span></span>
              <input
                className={`${inputClass} font-mono`}
                value={form.isbn10}
                onChange={(e) => setField('isbn10', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>
                <span className="acronym">ISBN-13</span>{' '}
                <span className="text-error" aria-hidden="true">*</span>
              </span>
              <input
                className={`${inputClass} font-mono ${fieldErrors.isbn13 ? 'border-error/60 focus:border-error focus:ring-error/20' : ''}`}
                value={form.isbn13}
                onChange={(e) => setField('isbn13', e.target.value)}
                aria-invalid={Boolean(fieldErrors.isbn13)}
                aria-describedby={fieldErrors.isbn13 ? 'edit-book-isbn13-error' : undefined}
                required
              />
              {fieldErrors.isbn13 && (
                <p id="edit-book-isbn13-error" role="alert" className="mt-1 text-xs font-medium text-error">
                  {fieldErrors.isbn13}
                </p>
              )}
            </label>
            <label>
              <span className={labelClass}>Tahun Terbit</span>
              <input
                className={`${inputClass} tabular-nums`}
                value={form.publicationYear}
                onChange={(e) => setField('publicationYear', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Jumlah Halaman</span>
              <input
                className={`${inputClass} tabular-nums`}
                value={form.pageCount}
                onChange={(e) => setField('pageCount', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Bahasa</span>
              <input
                className={inputClass}
                value={form.language}
                onChange={(e) => setField('language', e.target.value)}
              />
            </label>
            <label className="sm:col-span-2">
              <span className={labelClass}>URL Sampul</span>
              <input
                className={inputClass}
                value={form.coverUrl}
                onChange={(e) => setField('coverUrl', e.target.value)}
              />
            </label>
            <label className="sm:col-span-2">
              <span className={labelClass}>Deskripsi</span>
              <textarea
                className={`${inputClass} min-h-24 resize-y`}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
              />
            </label>
          </div>
        )}
      </div>
    </form>
  );
};
