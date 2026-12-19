import React from 'react';
import { BellRing, RefreshCw } from 'lucide-react';
import type { UpdaterApi } from '../../hooks/useAppUpdater';

interface AppSystemSectionProps {
  updater: UpdaterApi;
  pushSupported: boolean;
  pushConfigured: boolean;
  pushSubscribed: boolean;
  pushBusy: boolean;
  pushError: string | null;
  iosBrowserHint: boolean;
  onEnablePush: () => void;
  onDisablePush: () => void;
}

export const AppSystemSection: React.FC<AppSystemSectionProps> = ({
  updater,
  pushSupported,
  pushConfigured,
  pushSubscribed,
  pushBusy,
  pushError,
  iosBrowserHint,
  onEnablePush,
  onDisablePush,
}) => (
  <section
    id="sistem"
    className="scroll-mt-[152px] lg:scroll-mt-[84px] bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
  >
    <div className="px-4 py-3.5 sm:px-5 sm:py-4">
      <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
        <RefreshCw className="w-4 h-4 text-peach shrink-0" strokeWidth={1.6} aria-hidden="true" />
        <span>Pembaruan aplikasi</span>
      </h2>
      <p className="text-xs text-on-surface-subtle mt-0.5">
        Informasi rilis yang terpasang dan pemeriksaan versi terbaru.
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant">
      <div className="px-4 py-3 sm:px-5">
        <span className="block text-[11px] font-medium text-on-surface-subtle">
          Versi terpasang
        </span>
        <div className="mt-0.5 text-xs font-semibold tabular-nums text-on-surface">
          {updater.currentVersion} ({updater.currentVersionCode || 'local'})
        </div>
      </div>
      <div className="px-4 py-3 sm:px-5">
        <span className="block text-[11px] font-medium text-on-surface-subtle">
          Versi terbaru
        </span>
        <div className="mt-0.5 text-xs font-semibold tabular-nums text-on-surface">
          {updater.platform === 'desktop'
            ? updater.desktop.version || '-'
            : updater.manifest
            ? `${updater.manifest.version} (${updater.manifest.versionCode})`
            : '-'}
        </div>
      </div>
    </div>

    <div className="px-4 py-3.5 sm:px-5 space-y-3">
      {updater.platform === 'desktop' &&
        updater.desktop.available &&
        updater.desktop.version && (
          <div className="rounded-[12px] bg-primary-container p-3 space-y-2 text-xs text-on-primary-container">
            <div className="font-semibold">
              Pembaruan v{updater.desktop.version} tersedia
            </div>
            {updater.desktop.notes &&
              updater.desktop.notes.split('\n').map((line, index) =>
                line.trim() ? (
                  <div key={`${index}-${line}`}>{line.trim()}</div>
                ) : null,
              )}
            <div>
              <button
                type="button"
                onClick={updater.openDialog}
                className="btn-primary-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                Perbarui sekarang
              </button>
            </div>
          </div>
        )}
      {updater.platform === 'desktop' &&
        !updater.desktop.available &&
        updater.desktop.manualStatus === 'up_to_date' && (
          <p className="text-xs font-medium text-on-primary-container">
            Anda sudah menggunakan versi terbaru.
          </p>
        )}
      {updater.platform === 'desktop' &&
        updater.desktop.manualStatus === 'error' &&
        updater.desktop.error && (
          <p className="text-xs font-medium text-on-warning-container">
            Tidak dapat memeriksa pembaruan: {updater.desktop.error}
          </p>
        )}

      {updater.platform !== 'desktop' &&
        updater.status === 'available' &&
        updater.manifest && (
          <div className="rounded-[12px] bg-primary-container p-3 space-y-2 text-xs text-on-primary-container">
            <div className="font-semibold">
              Pembaruan v{updater.manifest.version} tersedia
            </div>
            {updater.manifest.changelog.map((entry, index) => (
              <div key={`${index}-${entry}`}>{entry}</div>
            ))}
            <div>
              <button
                type="button"
                onClick={updater.openDialog}
                className="btn-primary-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                Perbarui sekarang
              </button>
            </div>
          </div>
        )}
      {updater.platform !== 'desktop' &&
        updater.status === 'up_to_date' && (
          <p className="text-xs font-medium text-on-primary-container">
            Anda sudah menggunakan versi terbaru.
          </p>
        )}
      {updater.platform !== 'desktop' &&
        updater.status === 'unavailable' && (
          <p className="text-xs font-medium text-on-warning-container">
            {updater.statusMessage || 'Tidak dapat memeriksa pembaruan. Periksa koneksi internet.'}
          </p>
        )}
      {updater.platform !== 'desktop' &&
        updater.status === 'disabled' && (
          <p className="text-xs text-on-surface-subtle">
            {updater.platform === 'ios'
              ? 'Pembaruan aplikasi iOS dikelola melalui App Store atau TestFlight.'
              : updater.platform === 'android'
                ? 'Pemeriksaan pembaruan otomatis hanya aktif pada build rilis Android.'
                : 'Aplikasi web selalu memuat versi terbaru secara otomatis saat halaman dimuat ulang.'}
          </p>
        )}

      {(updater.platform === 'desktop' || updater.config.enabled) && (
        <button
          type="button"
          onClick={() => void updater.checkManually()}
          disabled={updater.checking}
          className="inline-flex min-h-[44px] touch-target-y items-center gap-2 rounded-full bg-surface-container px-5 text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-[0.38]"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${updater.checking ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            {updater.checking ? 'Memeriksa...' : 'Periksa pembaruan'}
          </span>
        </button>
      )}
    </div>

    {pushSupported && (
      <div className="px-4 py-4 sm:px-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BellRing
              className="w-4 h-4 text-primary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-on-surface">
              Notifikasi pembaruan (Web / iOS)
            </h3>
          </div>

          <span
            className={`rounded-[10px] px-2.5 py-1 text-[11px] font-semibold ${
              pushSubscribed
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            {pushSubscribed ? 'Aktif' : 'Nonaktif'}
          </span>
        </div>

        <p className="text-xs text-on-surface-subtle">
          Dapatkan pemberitahuan saat versi baru aplikasi tersedia di perangkat ini.
        </p>

        {!pushConfigured && (
          <p className="rounded-[12px] bg-surface-container-low p-3 text-xs text-on-surface-subtle">
            Notifikasi web push belum diaktifkan pada build ini (menunggu kunci VAPID pada konfigurasi deploy).
          </p>
        )}

        {iosBrowserHint && pushConfigured && (
          <p className="rounded-[12px] bg-warning-container p-3 text-xs text-on-warning-container">
            iOS hanya mengirim notifikasi ke aplikasi yang terpasang di Layar Utama. Di Safari, pilih <strong>Bagikan</strong> lalu{' '}
            <strong>Tambahkan ke Layar Utama</strong>, kemudian aktifkan dari sana.
          </p>
        )}

        {pushError && (
          <p
            role="alert"
            className="rounded-[12px] bg-error-container p-3 text-xs font-medium text-error"
          >
            {pushError}
          </p>
        )}

        {pushConfigured && (
          <div>
            {pushSubscribed ? (
              <button
                type="button"
                onClick={onDisablePush}
                disabled={pushBusy}
                className="inline-flex min-h-[44px] touch-target-y items-center gap-2 rounded-full bg-surface-container px-5 text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-[0.38]"
              >
                <span>
                  {pushBusy ? 'Memproses...' : 'Nonaktifkan notifikasi'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onEnablePush}
                disabled={pushBusy}
                className="btn-primary-tactile inline-flex min-h-[44px] touch-target-y items-center gap-2 rounded-full px-5 text-xs font-semibold disabled:opacity-[0.38]"
              >
                <BellRing className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {pushBusy ? 'Mengaktifkan...' : 'Aktifkan notifikasi'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    )}
  </section>
);
