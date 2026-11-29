import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import type { DownloadState } from '../../hooks/useAppUpdater';
import { getErrorMessage } from '../../lib/errorMessage';
import { openDownloadUrl, type UpdateManifest } from '../../services/updateService';

interface UpdateDialogProps {
  manifest: UpdateManifest;
  currentVersion: string;
  currentVersionCode: number;
  forced: boolean;
  download: DownloadState;
  installError: string | null;
  installPermissionRequired: boolean;
  onStartDownload: () => void;
  onCancelDownload: () => void;
  onInstall: () => Promise<void>;
  onOpenSettings: () => void;
  onClose: () => void;
  onDismiss: () => void;
}

function formatBytes(value: number): string {
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export const UpdateDialog: React.FC<UpdateDialogProps> = ({
  manifest,
  currentVersion,
  currentVersionCode,
  forced,
  download,
  installError,
  installPermissionRequired,
  onStartDownload,
  onCancelDownload,
  onInstall,
  onOpenSettings,
  onClose,
  onDismiss,
}) => {
  const [browserError, setBrowserError] = React.useState<string | null>(null);
  const downloading = download.phase === 'downloading';
  const percent = download.total > 0 ? Math.min(100, Math.round((download.received / download.total) * 100)) : 0;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !forced && !downloading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [forced, downloading, onClose]);

  const handleBrowserDownload = async () => {
    setBrowserError(null);
    try {
      await openDownloadUrl(manifest.downloadUrl);
    } catch (error) {
      setBrowserError(getErrorMessage(error));
    }
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pembaruan tersedia"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 modal-backdrop-enter"
    >
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[22px] sm:rounded-[18px] bg-surface-container-lowest shadow-xl overflow-hidden modal-sheet-enter">
        <div className="flex items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-5 py-3.5 shrink-0">
          <h2 className="text-sm font-bold text-on-surface text-balance">Pembaruan tersedia</h2>
          <button
            type="button"
            aria-label="Tutup dialog pembaruan"
            onClick={onClose}
            className="touch-target inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-outline-variant text-xs text-on-surface-body">
          <div className="grid grid-cols-2 divide-x divide-outline-variant tabular-nums">
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-on-surface-subtle">Terpasang</div>
              <div className="mt-0.5 font-semibold text-on-surface">{currentVersion} ({currentVersionCode})</div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-on-surface-subtle">Terbaru</div>
              <div className="mt-0.5 font-semibold text-on-primary-container">{manifest.version} ({manifest.versionCode})</div>
            </div>
          </div>

          <div className="space-y-3 p-5 modal-follow-through">
            {manifest.changelog.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold text-on-surface-variant">Catatan rilis</h3>
                <ul className="list-disc space-y-1 pl-4">
                  {manifest.changelog.map((entry, index) => (
                    <li key={`${index}-${entry}`}>{entry}</li>
                  ))}
                </ul>
              </div>
            )}

            {downloading && (
              <div className="space-y-1.5">
                <div className="h-2 overflow-hidden rounded-full bg-outline-variant">
                  <div className="h-full bg-primary transition-[width] duration-300 ease-standard" style={{ width: `${percent}%` }} />
                </div>
                <div className="flex justify-between tabular-nums text-[11px] font-medium text-on-surface-subtle">
                  <span>Mengunduh {percent}%</span>
                  <span>{formatBytes(download.received)} / {formatBytes(download.total)}</span>
                </div>
              </div>
            )}

            {download.phase === 'ready' && (
              <p className="rounded-[12px] bg-primary-container p-3 text-[11px] font-medium text-on-primary-container">
                <span className="acronym">APK</span> terverifikasi dan siap dipasang.
              </p>
            )}

            {download.error && <p className="text-[11px] text-error">Gagal mengunduh: {download.error}</p>}
            {installError && <p className="text-[11px] text-error">Gagal memasang: {installError}</p>}
            {browserError && <p className="text-[11px] text-error">{browserError}</p>}

            {forced && (
              <p className="rounded-[12px] bg-warning-container p-3 text-[11px] font-medium text-on-warning-container">
                Versi ini diperlukan. Tombol “Nanti” tidak tersedia.
              </p>
            )}

            <button
              type="button"
              onClick={() => void handleBrowserDownload()}
              className="touch-target-y text-[11px] font-medium text-on-surface-variant underline-offset-2 hover:text-primary hover:underline"
            >
              Unduh via browser sebagai ganti
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 sm:px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5 shrink-0">
          {!forced && !downloading && (
            <button type="button" onClick={onDismiss} className="touch-target min-h-[46px] rounded-full px-4 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container">
              Nanti
            </button>
          )}
          {downloading ? (
            <button
              type="button"
              onClick={onCancelDownload}
              className="min-h-[46px] rounded-full bg-surface-container px-5 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              Batal
            </button>
          ) : download.phase === 'ready' ? (
            <button
              type="button"
              onClick={() => void onInstall()}
              className="btn-primary-tactile min-h-[46px] inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Instal <span className="acronym">APK</span></span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartDownload}
              className="btn-primary-tactile min-h-[46px] inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh <span className="acronym">APK</span></span>
            </button>
          )}
          {download.phase === 'ready' && installPermissionRequired && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[44px] rounded-full px-3 text-[11px] font-semibold text-on-primary-container underline-offset-2 hover:bg-surface-container hover:underline"
            >
              Buka Pengaturan Izin Install
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
