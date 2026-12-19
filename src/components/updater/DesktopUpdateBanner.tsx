import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, RefreshCw, X } from 'lucide-react';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { PlayStoreUpdateProgress } from './PlayStoreUpdateProgress';

interface DesktopUpdateBannerProps {
  version: string | null;
  notes: string;
  downloading: boolean;
  error: string | null;
  onOpen: () => void;
  onUpdate: () => void;
  onDismiss: () => void;
}

interface DesktopUpdateDialogProps {
  currentVersion: string;
  version: string | null;
  notes: string;
  downloading: boolean;
  received: number;
  total: number;
  error: string | null;
  onUpdate: () => void;
  onClose: () => void;
  onDismiss: () => void;
}

function formatBytes(value: number): string {
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export const DesktopUpdateBanner: React.FC<DesktopUpdateBannerProps> = ({
  version,
  notes,
  downloading,
  error,
  onOpen,
  onUpdate,
  onDismiss,
}) => (
  <div className="fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top,0px))] z-[90] mx-auto flex max-w-lg items-center justify-between gap-4 rounded-[18px] border border-outline-variant/75 bg-surface-container-lowest p-4 shadow-[0_12px_32px_rgba(74,56,38,0.14)] surface-reveal">
    <button type="button" onClick={onOpen} className="min-w-0 text-left">
      <p className="text-sm font-bold text-on-surface">
        {version ? `Pembaruan v${version} tersedia` : 'Pembaruan tersedia'}
      </p>
      <p className="truncate text-xs text-on-surface-subtle">
        {error ? error : downloading ? 'Mengunduh dan memasang...' : notes || 'Klik untuk melihat detail pembaruan.'}
      </p>
    </button>
    <div className="flex shrink-0 items-center gap-2">
      {!downloading && (
        <button
          type="button"
          onClick={onDismiss}
          className="touch-target min-h-[44px] rounded-full px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container"
        >
          Nanti
        </button>
      )}
      <button
        type="button"
        onClick={onUpdate}
        disabled={downloading}
        className="btn-primary-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
      >
        {downloading ? (
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        {downloading ? 'Memperbarui' : 'Perbarui'}
      </button>
    </div>
  </div>
);

export const DesktopUpdateDialog: React.FC<DesktopUpdateDialogProps> = ({
  currentVersion,
  version,
  notes,
  downloading,
  received,
  total,
  error,
  onUpdate,
  onClose,
  onDismiss,
}) => {
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const noteLines = notes.split('\n').map((line) => line.trim()).filter(Boolean);
  const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;

  useDialogA11y({
    open: true,
    onClose,
    canClose: !downloading,
    dialogRef: dialogPanelRef,
  });

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pembaruan aplikasi tersedia"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 modal-backdrop-enter"
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden rounded-t-[22px] sm:rounded-[18px] bg-surface-container-lowest shadow-xl modal-sheet-enter focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-5 py-3.5 shrink-0">
          <h2 className="text-sm font-bold text-on-surface text-balance">Pembaruan aplikasi tersedia</h2>
          {!downloading && (
            <button
              type="button"
              aria-label="Tutup dialog pembaruan"
              onClick={onClose}
              className="touch-target inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-outline-variant text-xs text-on-surface-body">
          <div className="grid grid-cols-2 divide-x divide-outline-variant tabular-nums">
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-on-surface-subtle">Terpasang</div>
              <div className="mt-0.5 font-semibold text-on-surface">{currentVersion}</div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-on-surface-subtle">Terbaru</div>
              <div className="mt-0.5 font-semibold text-on-primary-container">{version || '-'}</div>
            </div>
          </div>

          <div className="space-y-3 p-5 modal-follow-through">
            <PlayStoreUpdateProgress
              active={downloading}
              indeterminate={total <= 0 || received <= 0}
              percent={percent}
              title={version ? `MeelieFont v${version}` : 'MeelieFont'}
              statusText={
                downloading
                  ? total > 0 && received > 0
                    ? `Mengunduh & memasang ${percent}%`
                    : 'Mengunduh & memasang...'
                  : 'Pembaruan aplikasi desktop siap'
              }
              detailText={
                downloading && total > 0
                  ? `${formatBytes(received)} / ${formatBytes(total)}`
                  : null
              }
            />

            {noteLines.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold text-on-surface-variant">Catatan rilis</h3>
                <ul className="list-disc space-y-1 pl-4">
                  {noteLines.map((line, index) => (
                    <li key={`${index}-${line}`}>{line.replace(/^-+\s*/, '')}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="rounded-[12px] bg-surface-container-low p-3 text-[11px] text-on-surface-body">
              Pembaruan akan diunduh, dipasang ke dalam aplikasi, dan aplikasi akan dimulai ulang secara otomatis.
            </p>

            {error && <p className="text-[11px] text-error">{error}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 sm:px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5 shrink-0">
          {!downloading && (
            <button
              type="button"
              onClick={onDismiss}
              className="touch-target min-h-[46px] rounded-full px-4 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container"
            >
              Nanti
            </button>
          )}
          <button
            type="button"
            onClick={onUpdate}
            disabled={downloading}
            className="btn-primary-tactile min-h-[46px] inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {downloading ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{downloading ? 'Memperbarui...' : 'Perbarui Sekarang'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
