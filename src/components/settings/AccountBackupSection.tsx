import React from 'react';
import {
  Cloud,
  Download,
  LogOut,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import type { UserRole } from '../../types/library';
import type { BackupFrequency } from '../../lib/cloudBackupScheduler';
import type { LocalStorageSummary } from '../../lib/localBackup';
import { roleLabel } from '../../lib/userRole';
import { OptionSelect, type SelectOption } from '../RoleSelect';

export const BACKUP_SCHEDULE_OPTIONS: readonly SelectOption<BackupFrequency>[] = [
  {
    value: 'off',
    label: 'Nonaktif',
    description: 'Cadangan otomatis dimatikan; buat cadangan secara manual.',
  },
  {
    value: 'daily',
    label: 'Harian',
    description: 'Cadangkan otomatis setiap 24 jam saat aplikasi terbuka.',
  },
  {
    value: 'weekly',
    label: 'Mingguan',
    description: 'Cadangkan otomatis setiap 7 hari saat aplikasi terbuka.',
  },
  {
    value: 'monthly',
    label: 'Bulanan',
    description: 'Cadangkan otomatis setiap 30 hari saat aplikasi terbuka.',
  },
];

export function getInitials(fullName: string, email: string): string {
  const source = (fullName || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

interface AccountBackupSectionProps {
  cloudMode: boolean;
  showConnectionShortcut?: boolean;
  userEmail: string | null;
  userRole: UserRole;
  canSignOut: boolean;
  confirmSignOut: boolean;
  signOutBusy: boolean;
  localSummary: LocalStorageSummary;
  backupBusy: boolean;
  backupError: string | null;
  backupScheduleFrequency: BackupFrequency;
  confirmClearLocal: boolean;
  restoreInputRef: React.RefObject<HTMLInputElement | null>;
  onRequestSignOut: () => void;
  onCancelSignOut: () => void;
  onConfirmSignOut: () => void;
  onScrollToConnection: () => void;
  onDownloadBackup: () => void;
  onSaveCloudBackup: () => void;
  onRestoreFile: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeBackupFrequency: (frequency: BackupFrequency) => void;
  onRequestClearLocal: () => void;
  onCancelClearLocal: () => void;
  onConfirmClearLocal: () => void;
}

export const AccountBackupSection: React.FC<AccountBackupSectionProps> = ({
  cloudMode,
  showConnectionShortcut = false,
  userEmail,
  userRole,
  canSignOut,
  confirmSignOut,
  signOutBusy,
  localSummary,
  backupBusy,
  backupError,
  backupScheduleFrequency,
  confirmClearLocal,
  restoreInputRef,
  onRequestSignOut,
  onCancelSignOut,
  onConfirmSignOut,
  onScrollToConnection,
  onDownloadBackup,
  onSaveCloudBackup,
  onRestoreFile,
  onChangeBackupFrequency,
  onRequestClearLocal,
  onCancelClearLocal,
  onConfirmClearLocal,
}) => {
  const activeBackupOption =
    BACKUP_SCHEDULE_OPTIONS.find((opt) => opt.value === backupScheduleFrequency) ??
    BACKUP_SCHEDULE_OPTIONS[0];
  const isBackupActive = backupScheduleFrequency !== 'off';

  return (
    <section
      id="akun"
      className="scroll-mt-[152px] lg:scroll-mt-[84px] bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
        <div>
          <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
            <UserCheck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>Akun &amp; penyimpanan perangkat</span>
          </h2>
          <p className="text-xs text-on-surface-subtle mt-0.5">
            Kelola sesi akun saat terhubung ke Cloud, serta cadangan data JSON sementara pada perangkat ini.
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-[10px] text-[11px] font-semibold ${
            cloudMode
              ? 'bg-primary-container text-on-primary-container'
              : 'bg-surface-container text-on-surface-variant'
          }`}
        >
          {cloudMode ? 'Sesi Cloud Aktif' : 'Mode Lokal (JSON perangkat)'}
        </span>
      </div>

      {/* Session / Sign out row */}
      <div className="p-4 sm:p-5 space-y-3">
        {cloudMode && canSignOut ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-on-primary-container"
                  aria-hidden="true"
                >
                  {getInitials(userEmail || roleLabel[userRole], userEmail || '')}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-on-surface">
                    {userEmail || 'Akun aktif'}
                  </p>
                  <p className="text-xs text-on-surface-subtle">
                    Peran: <span className="font-semibold text-on-surface-variant">{roleLabel[userRole]}</span>
                  </p>
                </div>
              </div>

              {!confirmSignOut && (
                <button
                  type="button"
                  onClick={onRequestSignOut}
                  className="inline-flex min-h-[44px] touch-target-y items-center gap-2 rounded-full bg-error-container/75 px-4 text-xs font-semibold text-error hover:bg-error-container transition-colors"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>Keluar akun</span>
                </button>
              )}
            </div>

            {confirmSignOut && (
              <div
                role="alert"
                className="rounded-[14px] bg-error-container/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <span className="text-xs font-semibold text-error">
                  Keluar dari akun ini pada perangkat?
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={signOutBusy}
                    onClick={onCancelSignOut}
                    className="min-h-[40px] touch-target-y px-4 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-45"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={signOutBusy}
                    onClick={onConfirmSignOut}
                    className="min-h-[40px] touch-target-y px-4 rounded-full bg-error text-on-error text-xs font-semibold hover:opacity-95 disabled:opacity-45"
                  >
                    {signOutBusy ? 'Keluar...' : 'Ya, keluar'}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-xl">
              <p className="text-xs font-semibold text-on-surface">
                Aplikasi berjalan tanpa login (Mode Lokal)
              </p>
              <p className="text-xs text-on-surface-subtle leading-relaxed">
                {showConnectionShortcut
                  ? 'Semua katalog buku dan catatan pinjaman disimpan sementara dalam format JSON di perangkat ini. Untuk masuk dengan akun, keluar akun, serta mengaktifkan pencarian metadata ISBN otomatis, hubungkan koneksi Cloud di bawah.'
                  : 'Semua katalog buku dan catatan pinjaman disimpan sementara dalam format JSON di perangkat ini.'}
              </p>
            </div>
            {showConnectionShortcut && (
              <button
                type="button"
                onClick={onScrollToConnection}
                className="inline-flex min-h-[44px] touch-target-y shrink-0 items-center gap-1.5 rounded-full bg-primary-container/80 px-4 text-xs font-semibold text-on-primary-container hover:bg-primary-container transition-colors"
              >
                <Cloud className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>Hubungkan ke Cloud</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Backup & storage */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="max-w-2xl">
          <h3 className="text-sm font-semibold text-on-surface">
            Cadangan data
          </h3>
          <p className="text-xs leading-5 text-on-surface-subtle mt-1">
            {cloudMode ? (
              'Data utama tersinkron ke Cloud Supabase. Buat backup tambahan atau unduh salinan JSON. Backup tidak memuat kunci API atau token login.'
            ) : (
              <>
                Tersimpan di perangkat ini:{' '}
                <span className="font-semibold text-on-surface tabular-nums">{localSummary.bookCount} buku</span>,{' '}
                <span className="font-semibold text-on-surface tabular-nums">{localSummary.loanCount} pinjaman</span>{' '}
                <span className="tabular-nums">
                  ({localSummary.approxBytes === 0
                    ? '0 KB'
                    : `~${Math.max(1, Math.round(localSummary.approxBytes / 1024))} KB`})
                </span>
                . Berkas JSON tidak pernah memuat kunci API atau token login.
              </>
            )}
          </p>
        </div>

        {backupError && (
          <p
            role="alert"
            className="rounded-[12px] bg-error-container px-3.5 py-2.5 text-xs font-medium text-error"
          >
            {backupError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={backupBusy}
            onClick={onDownloadBackup}
            className="inline-flex min-h-[44px] touch-target-y w-full items-center justify-center gap-2 rounded-[14px] bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-45 transition-colors"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>{backupBusy ? 'Menyiapkan...' : 'Unduh cadangan (.json)'}</span>
          </button>

          {cloudMode ? (
            <button
              type="button"
              disabled={backupBusy}
              onClick={onSaveCloudBackup}
              className="inline-flex min-h-[44px] touch-target-y w-full items-center justify-center gap-2 rounded-[14px] bg-primary-container/80 px-4 text-xs font-semibold text-on-primary-container hover:bg-primary-container disabled:opacity-45 transition-colors"
            >
              <Cloud className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>{backupBusy ? 'Menyiapkan...' : 'Simpan backup ke Supabase'}</span>
            </button>
          ) : (
            <>
              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                onChange={onRestoreFile}
                className="hidden"
                aria-label="Pilih berkas cadangan JSON"
              />
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex min-h-[44px] touch-target-y w-full items-center justify-center gap-2 rounded-[14px] bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-45 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>Pulihkan (.json)</span>
              </button>
            </>
          )}
        </div>

        {cloudMode && (
          <div className="rounded-[14px] border border-outline-variant/80 bg-surface-container p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="backup-schedule" className="text-xs font-semibold text-on-surface">
                Cadangan otomatis
              </label>
              <span
                className={`rounded-[10px] px-2.5 py-0.5 text-[11px] font-semibold ${
                  isBackupActive
                    ? 'bg-primary-container text-on-primary-container'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {activeBackupOption.label}
              </span>
            </div>
            <OptionSelect<BackupFrequency>
              triggerId="backup-schedule"
              ariaLabel="Jadwal cadangan otomatis"
              sheetTitle="Jadwal cadangan otomatis"
              closeLabel="Tutup pemilih jadwal cadangan"
              value={backupScheduleFrequency}
              options={BACKUP_SCHEDULE_OPTIONS}
              matchTriggerWidth
              triggerClassName="w-full bg-surface-container-lowest hover:bg-surface-container-low border border-outline-variant/80"
              onChange={onChangeBackupFrequency}
            />
            <p className="text-[11px] leading-4 text-on-surface-subtle">
              Berjalan otomatis saat aplikasi terbuka, sudah masuk akun, dan interval jatuh tempo. Cadangan tidak memuat kunci API atau token.
            </p>
          </div>
        )}

        {!cloudMode && !confirmClearLocal && (
          <button
            type="button"
            disabled={backupBusy}
            onClick={onRequestClearLocal}
            className="inline-flex min-h-[44px] touch-target-y w-full items-center justify-center gap-2 rounded-[14px] bg-error-container/65 px-4 text-xs font-semibold text-error hover:bg-error-container disabled:opacity-45 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>Hapus data lokal</span>
          </button>
        )}

        {!cloudMode && confirmClearLocal && (
          <div
            role="alert"
            className="rounded-[14px] bg-error-container/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <span className="text-xs font-semibold text-error">
              Hapus seluruh data sementara (buku, pinjaman, profil) di perangkat ini?
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onCancelClearLocal}
                className="min-h-[40px] touch-target-y px-4 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirmClearLocal}
                className="min-h-[40px] touch-target-y px-4 rounded-full bg-error text-on-error text-xs font-semibold hover:opacity-95"
              >
                Ya, hapus
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
