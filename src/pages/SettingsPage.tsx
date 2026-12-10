import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Download,
  LogOut,
  RefreshCw,
  Smartphone,
  Building,
  Cloud,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Save,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import type { UpdaterApi } from '../hooks/useAppUpdater';
import {
  describeNotificationError,
  disableAndroidNotifications,
  enableAndroidNotifications,
  getNotificationStatus,
  getPushSubscription,
  getVapidPublicKey,
  isAndroidPlatform,
  isIosDevice,
  isIosStandalone,
  isValidVapidPublicKey,
  isWebPushSupported,
  NotificationStatus,
  savePushSubscription,
  showTestNotification,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/pushService';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { LibrarySettings, UserRole } from '../types/library';
import { Skeleton } from '../components/Skeleton';
import { OptionSelect, RoleOption, RoleSelect, type SelectOption } from '../components/RoleSelect';
import { useToast } from '../components/ToastProvider';
import { toLocalDateString } from '../lib/loans';
import {
  applyLocalBackupToDevice,
  buildLocalBackupPayload,
  clearLocalDeviceData,
  getLocalStorageSummary,
  parseAndValidateLocalBackup,
} from '../lib/localBackup';
import { saveBackupToSupabase } from '../lib/cloudBackup';
import {
  readBackupSchedule,
  setBackupScheduleFrequency,
  type BackupFrequency,
} from '../lib/cloudBackupScheduler';
import {
  buildTimeSupabaseUrl,
  configureSupabase,
  effectiveSupabaseKey,
  effectiveSupabaseUrl,
  isSupabaseConfigured,
  resetSupabaseConfig,
  supabase,
} from '../lib/supabase';
import { roleLabel } from '../lib/userRole';

const BACKUP_SCHEDULE_OPTIONS: readonly SelectOption<BackupFrequency>[] = [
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

const HIDE_DATABASE_CONNECTION_UI = true;

interface RoleAssignment {
  user_id: string;
  full_name: string;
  email: string;
  role_name: UserRole | null;
}

interface AccessRequest {
  user_id: string;
  full_name: string;
  email: string;
  requested_at: string;
  status: string;
}
const getInitials = (fullName: string, email: string): string => {
  const source = (fullName || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
};

interface SettingsPageProps {
  updater: UpdaterApi;
  userRole?: UserRole;
  cloudMode?: boolean;
  userEmail?: string | null;
  onSignOut?: () => void | Promise<void>;
  onRefreshAppState?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  userRole = 'Administrator',
  cloudMode = isSupabaseConfigured,
  userEmail = null,
  onSignOut,
  onRefreshAppState = () => {},
  updater,
}) => {
  const { notify } = useToast();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [localSummary, setLocalSummary] = useState(() => getLocalStorageSummary());
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupScheduleFrequency, setBackupScheduleFrequencyState] = useState<BackupFrequency>(
    () => readBackupSchedule().frequency,
  );
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const [settings, setSettings] = useState<LibrarySettings>(
    LibraryService.getSettings(),
  );
  const [supabaseUrl, setSupabaseUrl] = useState(effectiveSupabaseUrl || '');
  const [supabaseKey, setSupabaseKey] = useState(effectiveSupabaseKey || '');
  const [showSupabaseKey, setShowSupabaseKey] = useState(false);
  const [showSupabaseConfig, setShowSupabaseConfig] = useState(!isSupabaseConfigured);
  const [pendingHostConfirm, setPendingHostConfirm] = useState<string | null>(
    null,
  );
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState(
    'Pengaturan berhasil disimpan.',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pushSupported] = useState(() => isWebPushSupported());
  const [pushConfigured] = useState(() => isValidVapidPublicKey(getVapidPublicKey()));
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [roleSelections, setRoleSelections] = useState<Record<string, UserRole>>(
    {},
  );
  const [roleLoading, setRoleLoading] = useState(false);
  const [roleBusyUserId, setRoleBusyUserId] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);

  const iosBrowserHint = pushSupported && isIosDevice() && !isIosStandalone();
  const canManageRoles = userRole === 'Owner' || userRole === 'Administrator';
  const canEditLibraryProfile = !cloudMode || canManageRoles;

  const loadRoleManagement = async () => {
    if (!supabase || !canManageRoles) return;
    setRoleLoading(true);
    setRoleError(null);
    try {
      const [assignmentsResult, requestsResult] = await Promise.all([
        supabase.rpc('list_library_role_assignments'),
        supabase.rpc('list_library_access_requests'),
      ]);
      if (assignmentsResult.error) throw assignmentsResult.error;
      if (requestsResult.error) throw requestsResult.error;
      setRoleAssignments((assignmentsResult.data || []) as RoleAssignment[]);
      setAccessRequests((requestsResult.data || []) as AccessRequest[]);
    } catch (error) {
      setRoleError(error instanceof Error ? error.message : String(error));
    } finally {
      setRoleLoading(false);
    }
  };

  useEffect(() => {
    void loadRoleManagement();
  }, [canManageRoles]);

  const [notificationStatus, setNotificationStatus] = useState<NotificationStatus | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [notificationNotice, setNotificationNotice] = useState<string | null>(null);

  const refreshNotificationStatus = useCallback(async () => {
    const status = await getNotificationStatus();
    setNotificationStatus(status);
  }, []);

  useEffect(() => {
    void refreshNotificationStatus();
  }, [refreshNotificationStatus]);

  const handleRoleChange = async (userId: string) => {
    if (!supabase) return;
    const role =
      roleSelections[userId] ||
      roleAssignments.find((item) => item.user_id === userId)?.role_name;
    if (!role) {
      setRoleError('Pilih peran sebelum menyimpan perubahan.');
      return;
    }
    setRoleBusyUserId(userId);
    setRoleError(null);
    setRoleNotice(null);
    try {
      const { error } = await supabase.rpc('set_library_user_role', {
        p_user_id: userId,
        p_role_name: role,
      });
      if (error) throw error;
      setRoleNotice(`Peran ${roleLabel[role]} berhasil disimpan.`);
      await loadRoleManagement();
      onRefreshAppState();
    } catch (error) {
      setRoleError(error instanceof Error ? error.message : String(error));
    } finally {
      setRoleBusyUserId(null);
    }
  };

  useEffect(() => {
    if (!pushSupported) return;
    let cancelled = false;
    void getPushSubscription()
      .then((subscription) => {
        if (!cancelled) setPushSubscribed(Boolean(subscription));
      })
      .catch(() => {
        /* no registration yet */
      });
    return () => {
      cancelled = true;
    };
  }, [pushSupported]);

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushError(null);
    try {
      const payload = await subscribeToPush();
      await savePushSubscription(payload, isIosDevice() ? 'ios-pwa' : 'web');
      setPushSubscribed(true);
    } catch (error) {
      setPushError(error instanceof Error ? error.message : String(error));
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushError(null);
    try {
      await unsubscribeFromPush();
      setPushSubscribed(false);
    } catch (error) {
      setPushError(error instanceof Error ? error.message : String(error));
    } finally {
      setPushBusy(false);
    }
  };

  const executeSave = async (allowHostSwitch: boolean) => {
    setErrorMessage(null);
    setSaveSuccess(false);
    setPendingHostConfirm(null);
    setSavingSettings(true);

    try {
      let configChanged = false;
      if (supabaseUrl && supabaseKey) {
        const nextUrl = supabaseUrl.trim().replace(/\/+$/, '');
        const currentUrl = effectiveSupabaseUrl.trim().replace(/\/+$/, '');
        const nextKey = supabaseKey.trim();
        configChanged =
          nextUrl !== currentUrl || nextKey !== effectiveSupabaseKey.trim();
        if (configChanged) {
          let buildHost = '';
          let nextHost = '';
          try {
            buildHost = new URL(buildTimeSupabaseUrl).hostname;
          } catch {
            // No build-time URL to compare against.
          }
          try {
            nextHost = new URL(nextUrl).hostname;
          } catch {
            // configureSupabase will report the malformed URL.
          }
          if (
            !allowHostSwitch &&
            buildHost &&
            nextHost &&
            nextHost !== buildHost
          ) {
            setPendingHostConfirm(nextHost);
            setSavingSettings(false);
            return;
          }
          const configResult = configureSupabase(nextUrl, nextKey);
          if (!configResult.success) {
            setErrorMessage(
              configResult.error || 'Gagal memperbarui konfigurasi Supabase.',
            );
            return;
          }
        }
      }

      if (!canEditLibraryProfile) {
        if (configChanged) {
          setSaveSuccessMessage(
            'Koneksi Supabase diperbarui. Masuk ulang ke proyek baru bila diminta.',
          );
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 3200);
          onRefreshAppState();
        } else {
          setErrorMessage('Hanya Admin yang dapat mengubah identitas perpustakaan saat Mode Cloud.');
        }
        return;
      }

      try {
        await LibraryService.updateSettings(settings);
        setSaveSuccessMessage(
          configChanged
            ? 'Koneksi Supabase dan pengaturan perpustakaan disimpan. Masuk ulang ke proyek baru bila diminta.'
            : 'Pengaturan berhasil disimpan.',
        );
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3200);
      } catch (err: unknown) {
        if (!configChanged) throw err;
        const message =
          err instanceof Error ? err.message : 'kesalahan tidak dikenal';
        setErrorMessage(
          `Koneksi Supabase tersimpan, tetapi pengaturan perpustakaan belum tersimpan ke cloud (${message}). Masuk ulang lalu simpan lagi.`,
        );
      }
      onRefreshAppState();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan pengaturan.';
      setErrorMessage(message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSave(false);
  };

  const handleConfirmResetToSandbox = () => {
    resetSupabaseConfig();
    setSupabaseUrl('');
    setSupabaseKey('');
    setConfirmingReset(false);
    setPendingHostConfirm(null);
    onRefreshAppState();
  };

  const refreshLocalSummary = useCallback(() => {
    setLocalSummary(getLocalStorageSummary());
  }, []);

  const handleConfirmSignOut = async () => {
    if (!onSignOut || signOutBusy) return;
    setSignOutBusy(true);
    try {
      await onSignOut();
    } finally {
      setSignOutBusy(false);
      setConfirmSignOut(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    setBackupError(null);
    try {
      const [books, loanResult] = await Promise.all([
        LibraryService.getAllBooks(),
        LoanService.getLoans(),
      ]);
      const payload = buildLocalBackupPayload({
        books,
        loans: loanResult.loans,
        settings,
      });
      const json = JSON.stringify(payload, null, 2);
      const fileName = `meeliefont-backup-${toLocalDateString()}.json`;

      if (isAndroidPlatform()) {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          try {
            const shareFile = new File([json], fileName, { type: 'application/json' });
            const canShareFile =
              typeof navigator.canShare === 'function' &&
              navigator.canShare({ files: [shareFile] });
            if (canShareFile) {
              await navigator.share({
                title: 'Cadangan MeelieFont',
                files: [shareFile],
              });
              notify({
                tone: 'success',
                title: 'Cadangan JSON dibagikan',
                description: `${payload.books.length} buku dan ${payload.loans.length} pinjaman siap disimpan.`,
              });
              return;
            }
          } catch (shareError) {
            if (shareError instanceof DOMException && shareError.name === 'AbortError') {
              return;
            }
          }
        }

        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(json);
          notify({
            tone: 'success',
            title: 'Cadangan JSON disalin ke clipboard',
            description: `${payload.books.length} buku dan ${payload.loans.length} pinjaman disalin. Tempel dan simpan sebagai berkas .json.`,
          });
          return;
        }
      }

      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify({
        tone: 'success',
        title: 'Cadangan JSON diunduh',
        description: `${payload.books.length} buku dan ${payload.loans.length} pinjaman disimpan ke berkas JSON.`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal membuat berkas cadangan JSON.';
      setBackupError(message);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleSaveCloudBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    setBackupError(null);
    try {
      const [books, loanResult] = await Promise.all([
        LibraryService.getAllBooks(),
        LoanService.getLoans(),
      ]);
      const payload = buildLocalBackupPayload({
        books,
        loans: loanResult.loans,
        settings,
      });
      await saveBackupToSupabase(payload);
      notify({
        tone: 'success',
        title: 'Backup cloud disimpan',
        description: `${payload.books.length} buku dan ${payload.loans.length} pinjaman disimpan ke Supabase.`,
      });
    } catch (error) {
      setBackupError(
        error instanceof Error ? error.message : 'Backup cloud gagal disimpan.',
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBackupBusy(true);
    setBackupError(null);
    try {
      const rawText = await file.text();
      const parsed = parseAndValidateLocalBackup(rawText);
      if (!parsed.ok) {
        setBackupError(parsed.error);
        return;
      }
      applyLocalBackupToDevice(parsed.data);
      setSettings(LibraryService.getSettings());
      refreshLocalSummary();
      notify({
        tone: 'success',
        title: 'Data lokal dipulihkan',
        description: `${parsed.data.books.length} buku dan ${parsed.data.loans.length} pinjaman dimuat ke perangkat ini.`,
      });
      onRefreshAppState();
    } catch (error) {
      setBackupError(
        error instanceof Error ? error.message : 'Berkas cadangan gagal dibaca.',
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmClearLocal = () => {
    clearLocalDeviceData();
    setConfirmClearLocal(false);
    setBackupError(null);
    setSettings(LibraryService.getSettings());
    refreshLocalSummary();
    notify({
      tone: 'success',
      title: 'Data lokal perangkat dihapus',
      description: 'Penyimpanan JSON sementara pada perangkat ini sudah dikosongkan.',
    });
    onRefreshAppState();
  };

  const navLinks = useMemo<Array<{ id: string; href: string; label: string }>>(
    () => [
      { id: 'akun', href: '#akun', label: 'Akun & data' },
      { id: 'profil', href: '#profil', label: 'Profil perpustakaan' },
      ...(HIDE_DATABASE_CONNECTION_UI ? [] : [{ id: 'koneksi', href: '#koneksi', label: 'Koneksi database' }]),
      ...(canManageRoles ? [{ id: 'akses', href: '#akses', label: 'Peran & akses' }] : []),
      { id: 'sistem', href: '#sistem', label: 'Aplikasi & notifikasi' },
    ],
    [canManageRoles],
  );

  const [activeSection, setActiveSection] = useState<string>('akun');
  const [headerHeight, setHeaderHeight] = useState<number>(62);
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobilePillRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const scrollLockUntilRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    const headerEl = document.querySelector<HTMLElement>('.main-header');
    const measureHeader = () => {
      if (!headerEl) return;
      const rect = headerEl.getBoundingClientRect();
      if (rect.height > 0) {
        setHeaderHeight(Math.round(rect.height));
      }
    };

    measureHeader();

    let resizeObserver: ResizeObserver | null = null;
    if (headerEl && typeof window.ResizeObserver === 'function') {
      resizeObserver = new window.ResizeObserver(measureHeader);
      resizeObserver.observe(headerEl);
    }

    window.addEventListener('resize', measureHeader);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureHeader);
    };
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    setActiveSection(sectionId);
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const sectionEl = document.getElementById(sectionId);
    if (!sectionEl) return;

    scrollLockUntilRef.current = Date.now() + 550;

    const headerEl = document.querySelector<HTMLElement>('.main-header');
    const measuredHeaderH = headerEl ? headerEl.getBoundingClientRect().height : 0;
    const mobileNavEl = mobileNavRef.current;
    const measuredMobileNavH =
      mobileNavEl && mobileNavEl.offsetParent !== null
        ? mobileNavEl.getBoundingClientRect().height
        : 0;

    const offset = measuredHeaderH + measuredMobileNavH + 14;
    const targetTop = Math.max(
      0,
      Math.round(window.scrollY + sectionEl.getBoundingClientRect().top - offset),
    );

    window.scrollTo({ top: targetTop, behavior: 'smooth' });
    window.history.replaceState(null, '', `#${sectionId}`);
  }, []);

  const handleJumpToSection = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
      event.preventDefault();
      scrollToSection(sectionId);
    },
    [scrollToSection],
  );

  useEffect(() => {
    const pillEl = mobilePillRefs.current.get(activeSection);
    if (pillEl && typeof pillEl.scrollIntoView === 'function') {
      pillEl.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }, [activeSection]);

  useEffect(() => {
    const ids = navLinks.map((item) => item.id);
    if (ids.length === 0 || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    const hashId = window.location.hash.replace(/^#/, '');
    if (hashId && ids.includes(hashId)) {
      setActiveSection(hashId);
    }

    let observer: IntersectionObserver | null = null;
    if (typeof window.IntersectionObserver === 'function') {
      observer = new window.IntersectionObserver(
        (entries) => {
          if (Date.now() < scrollLockUntilRef.current) return;
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible[0]?.target.id) {
            setActiveSection(visible[0].target.id);
          }
        },
        {
          rootMargin: '-22% 0px -60% 0px',
          threshold: [0, 0.25, 0.5],
        },
      );

      for (const id of ids) {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      }
    }

    const handleScrollBottom = () => {
      if (Date.now() < scrollLockUntilRef.current) return;
      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight > 0 && docHeight - scrollBottom < 48) {
        setActiveSection(ids[ids.length - 1]);
      }
    };

    window.addEventListener('scroll', handleScrollBottom, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', handleScrollBottom);
    };
  }, [navLinks]);

  const roleOptions = useMemo<RoleOption[]>(() => {
    const base: RoleOption[] = [
      { value: 'Member', label: roleLabel.Member, description: 'Lihat koleksi & catat pinjaman sendiri' },
      { value: 'Librarian', label: roleLabel.Librarian, description: 'Kelola rak buku, katalog & sirkulasi' },
      { value: 'Administrator', label: roleLabel.Administrator, description: 'Atur pengguna, koneksi & pembaruan' },
    ];
    if (userRole === 'Owner') {
      base.push({ value: 'Owner', label: roleLabel.Owner, description: 'Kontrol penuh atas seluruh perpustakaan' });
    }
    return base;
  }, [userRole]);

  const inputClass =
    'w-full min-h-[48px] px-4 py-2.5 bg-surface-container border border-transparent rounded-[14px] text-sm text-on-surface placeholder-on-surface-variant focus:bg-surface-container-high focus:outline-none focus:border-secondary/60 focus:ring-2 focus:ring-secondary/25 disabled:opacity-65 transition-colors';
  const labelClass = 'block text-xs font-semibold text-on-surface-variant mb-1.5';

  return (
    <div className="max-w-5xl space-y-6 pb-8">
      {/* Header + System Summary Grouped Strip */}
      <header className="space-y-4">
        <div>
          <h1 className="page-title">
            Pengaturan
          </h1>
          <p className="mt-1 text-[13px] sm:text-[15px] leading-[1.55] text-on-surface-variant">
            Kelola identitas perpustakaan, sinkronisasi cloud, hak akses tim, dan pembaruan perangkat.
          </p>
        </div>

        <div className="rounded-[14px] bg-surface-container px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-on-surface-body">
          <div className="inline-flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-container text-primary shrink-0">
              {isSupabaseConfigured ? (
                <Cloud className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <HardDrive className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              )}
            </span>
            <span className="text-on-surface-subtle">Penyimpanan:</span>
            <span className="font-semibold text-on-surface">
              {isSupabaseConfigured ? 'Cloud Supabase' : 'Lokal'}
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-tertiary-container text-tertiary shrink-0">
              <Users className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <span className="text-on-surface-subtle">Peran:</span>
            <span className="font-semibold text-on-surface">{roleLabel[userRole]}</span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sky-container text-sky shrink-0">
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <span className="text-on-surface-subtle">Versi:</span>
            <span className="font-semibold tabular-nums text-on-surface">v{updater.currentVersion}</span>
          </div>
        </div>
      </header>

      {saveSuccess && (
        <div
          role="status"
          className="rounded-[18px] bg-primary-container px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-on-primary-container"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>{saveSuccessMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[18px] bg-error-container px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-error"
        >
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Two-Column iOS Grouped Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-5 items-start">
        <nav
          aria-label="Bagian pengaturan"
          className="hidden lg:flex flex-col gap-0.5 sticky top-16 rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] p-1.5"
        >
          {navLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleJumpToSection(event, link.id)}
                className={`rounded-[12px] px-3 py-2.5 text-xs transition-colors ${
                  isActive
                    ? 'bg-primary-container/85 text-on-primary-container font-bold shadow-[0_1px_2px_rgba(27,109,67,0.08)]'
                    : 'font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-primary-container'
                }`}
              >
                <span className="reserve-bold" data-label={link.label}>
                  {link.label}
                </span>
              </a>
            );
          })}
        </nav>

        <nav
          ref={mobileNavRef}
          aria-label="Navigasi cepat pengaturan"
          style={{ top: headerHeight }}
          className="sticky z-20 flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 py-2.5 bg-surface/95 backdrop-blur-md border-b border-outline-variant/45"
        >
          {navLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.href}
                ref={(el) => {
                  if (el) {
                    mobilePillRefs.current.set(link.id, el);
                  } else {
                    mobilePillRefs.current.delete(link.id);
                  }
                }}
                href={link.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleJumpToSection(event, link.id)}
                className={`shrink-0 touch-target-y rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-[0_2px_8px_rgba(27,109,67,0.22)]'
                    : 'bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.05)] text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="space-y-5 min-w-0">
          {/* 0. Account & Local JSON Storage */}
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
              {cloudMode && onSignOut ? (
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
                        onClick={() => setConfirmSignOut(true)}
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
                          onClick={() => setConfirmSignOut(false)}
                          className="min-h-[40px] touch-target-y px-4 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-45"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={signOutBusy}
                          onClick={() => void handleConfirmSignOut()}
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
                      Semua katalog buku dan catatan pinjaman disimpan sementara dalam format JSON di perangkat ini. Untuk masuk dengan akun, keluar akun, serta mengaktifkan pencarian metadata ISBN otomatis, hubungkan koneksi Cloud di bawah.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection('koneksi')}
                    className="inline-flex min-h-[44px] touch-target-y shrink-0 items-center gap-1.5 rounded-full bg-primary-container/80 px-4 text-xs font-semibold text-on-primary-container hover:bg-primary-container transition-colors"
                  >
                    <Cloud className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                    <span>Hubungkan ke Cloud</span>
                  </button>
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
                        Tersimpan di perangkat ini: <span className="font-semibold text-on-surface tabular-nums">{localSummary.bookCount} buku</span>,{' '}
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
                  onClick={() => void handleDownloadBackup()}
                  className="inline-flex min-h-[44px] touch-target-y w-full items-center justify-center gap-2 rounded-[14px] bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-highest disabled:opacity-45 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{backupBusy ? 'Menyiapkan...' : 'Unduh cadangan (.json)'}</span>
                </button>

                {cloudMode && (
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleSaveCloudBackup()}
                    className="inline-flex min-h-[44px] touch-target-y w-full items-center justify-center gap-2 rounded-[14px] bg-primary-container/80 px-4 text-xs font-semibold text-on-primary-container hover:bg-primary-container disabled:opacity-45 transition-colors"
                  >
                    <Cloud className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                    <span>{backupBusy ? 'Menyiapkan...' : 'Simpan backup ke Supabase'}</span>
                  </button>
                )}

                {!cloudMode && (
                  <>
                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={(event) => void handleRestoreFile(event)}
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

              {cloudMode && (() => {
                const activeBackupOption =
                  BACKUP_SCHEDULE_OPTIONS.find((opt) => opt.value === backupScheduleFrequency) ??
                  BACKUP_SCHEDULE_OPTIONS[0];
                const isBackupActive = backupScheduleFrequency !== 'off';
                return (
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
                      onChange={(frequency) => {
                        const updated = setBackupScheduleFrequency(frequency).frequency;
                        setBackupScheduleFrequencyState(updated);
                        const chosen = BACKUP_SCHEDULE_OPTIONS.find((opt) => opt.value === updated);
                        notify({
                          tone: 'success',
                          title: updated === 'off'
                            ? 'Cadangan otomatis dinonaktifkan'
                            : `Cadangan otomatis: ${chosen?.label ?? updated}`,
                          description: chosen?.description,
                        });
                      }}
                    />
                    <p className="text-[11px] leading-4 text-on-surface-subtle">
                      Berjalan otomatis saat aplikasi terbuka, sudah masuk akun, dan interval jatuh tempo. Cadangan tidak memuat kunci API atau token.
                    </p>
                  </div>
                );
              })()}

              {!cloudMode && !confirmClearLocal && (
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => setConfirmClearLocal(true)}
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
                      onClick={() => setConfirmClearLocal(false)}
                      className="min-h-[40px] touch-target-y px-4 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClearLocal}
                      className="min-h-[40px] touch-target-y px-4 rounded-full bg-error text-on-error text-xs font-semibold hover:opacity-95"
                    >
                      Ya, hapus
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Form covers Profile + Database */}
          <form onSubmit={handleSaveSettings} className="space-y-5">
            {/* 1. Library Profile */}
            <section
              id="profil"
              className="scroll-mt-[152px] lg:scroll-mt-[84px] bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3.5 sm:px-5 sm:py-4">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
                    <Building className="w-4 h-4 text-primary shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>Profil perpustakaan</span>
                  </h2>
                  <p className="text-xs text-on-surface-subtle mt-0.5">
                    {canEditLibraryProfile
                      ? 'Identitas ini ditampilkan pada Beranda dan header laporan cetak.'
                      : 'Hanya Admin yang dapat mengubah identitas perpustakaan saat Mode Cloud.'}
                  </p>
                </div>
                {!canEditLibraryProfile && (
                  <span className="px-2.5 py-1 rounded-[10px] text-[11px] font-semibold bg-surface-container text-on-surface-variant">
                    Hanya baca
                  </span>
                )}
              </div>

              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="settings-lib-name" className={labelClass}>
                    Nama perpustakaan
                  </label>
                  <input
                    id="settings-lib-name"
                    type="text"
                    disabled={!canEditLibraryProfile}
                    value={settings.library_info.name}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        library_info: {
                          ...settings.library_info,
                          name: e.target.value,
                        },
                      })
                    }
                    className={`${inputClass} font-medium`}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="settings-lib-code" className={labelClass}>
                    Kode cabang
                  </label>
                  <input
                    id="settings-lib-code"
                    type="text"
                    disabled={!canEditLibraryProfile}
                    value={settings.library_info.code}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        library_info: {
                          ...settings.library_info,
                          code: e.target.value,
                        },
                      })
                    }
                    className={`${inputClass} font-mono`}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="settings-lib-address" className={labelClass}>
                    Alamat
                  </label>
                  <input
                    id="settings-lib-address"
                    type="text"
                    disabled={!canEditLibraryProfile}
                    value={settings.library_info.address}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        library_info: {
                          ...settings.library_info,
                          address: e.target.value,
                        },
                      })
                    }
                    placeholder="Contoh: Ruang Baca Lt. 2"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="settings-lib-email" className={labelClass}>
                    Email kontak
                  </label>
                  <input
                    id="settings-lib-email"
                    type="email"
                    disabled={!canEditLibraryProfile}
                    value={settings.library_info.email}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        library_info: {
                          ...settings.library_info,
                          email: e.target.value,
                        },
                      })
                    }
                    placeholder="perpus@domain.id"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* 2. Database Connection */}
            {!HIDE_DATABASE_CONNECTION_UI && (() => {
              const isConfigExpanded =
                !isSupabaseConfigured ||
                showSupabaseConfig ||
                Boolean(pendingHostConfirm) ||
                confirmingReset;
              let connectedHost = '';
              if (effectiveSupabaseUrl) {
                try {
                  connectedHost = new URL(effectiveSupabaseUrl).hostname;
                } catch {
                  connectedHost = effectiveSupabaseUrl;
                }
              }

              return (
                <section
                  id="koneksi"
                  className="scroll-mt-[152px] lg:scroll-mt-[84px] bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
                    <div>
                      <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
                        <Database className="w-4 h-4 text-sky shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        <span>Koneksi database &amp; metadata buku</span>
                      </h2>
                      <p className="text-xs text-on-surface-subtle mt-0.5 max-w-xl">
                        Satu koneksi Supabase (URL + Publishable Key) menyalakan sinkronisasi Cloud, login/keluar akun, dan pencarian metadata ISBN lewat Edge Function <span className="font-mono">book-metadata</span>. Kunci API rahasia tetap aman di server.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-[10px] text-[11px] font-semibold ${
                          isSupabaseConfigured
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        {isSupabaseConfigured ? 'Terhubung ke Cloud' : 'Mode Lokal'}
                      </span>
                      {isSupabaseConfigured && isConfigExpanded && !pendingHostConfirm && !confirmingReset && (
                        <button
                          type="button"
                          aria-expanded={true}
                          onClick={() => setShowSupabaseConfig(false)}
                          className="min-h-[36px] touch-target-y rounded-full bg-surface-container px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                        >
                          Sembunyikan
                        </button>
                      )}
                    </div>
                  </div>

                  {!isConfigExpanded ? (
                    <div className="px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 text-xs text-on-surface-variant">
                        <span className="text-on-surface-subtle">Host aktif: </span>
                        <span className="font-mono font-medium text-on-surface break-all">
                          {connectedHost || 'Cloud aktif'}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-expanded={false}
                        onClick={() => setShowSupabaseConfig(true)}
                        className="inline-flex min-h-[40px] touch-target-y items-center gap-1.5 rounded-full bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                      >
                        <span>Ubah konfigurasi</span>
                        <ChevronDown className="h-3.5 w-3.5 text-on-surface-variant" strokeWidth={1.6} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="p-4 sm:p-5 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label htmlFor="settings-supabase-url" className={labelClass}>
                              Supabase URL
                            </label>
                            <input
                              id="settings-supabase-url"
                              type="text"
                              value={supabaseUrl}
                              onChange={(e) => {
                                setSupabaseUrl(e.target.value);
                                if (pendingHostConfirm) setPendingHostConfirm(null);
                              }}
                              placeholder="https://xyzproject.supabase.co"
                              className={`${inputClass} font-mono text-xs`}
                            />
                          </div>

                          <div>
                            <label htmlFor="settings-supabase-key" className={labelClass}>
                              Publishable / Anon Key
                            </label>
                            <div className="relative">
                              <input
                                id="settings-supabase-key"
                                type={showSupabaseKey ? 'text' : 'password'}
                                value={supabaseKey}
                                onChange={(e) => setSupabaseKey(e.target.value)}
                                placeholder="sbp_... atau eyJhbGciOi..."
                                className={`${inputClass} pr-11 font-mono text-xs`}
                              />
                              <button
                                type="button"
                                onClick={() => setShowSupabaseKey((prev) => !prev)}
                                aria-label={
                                  showSupabaseKey
                                    ? 'Sembunyikan kunci Supabase'
                                    : 'Tampilkan kunci Supabase'
                                }
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 touch-target items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface"
                              >
                                {showSupabaseKey ? (
                                  <EyeOff className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                                ) : (
                                  <Eye className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {pendingHostConfirm && (
                          <div
                            role="alert"
                            className="rounded-[12px] bg-warning-container p-3.5 space-y-2.5"
                          >
                            <p className="text-xs font-medium text-on-warning-container">
                              Koneksi akan diarahkan ke host <span className="font-mono font-semibold">{pendingHostConfirm}</span>. Pastikan host tersebut milik proyek Supabase yang tepercaya.
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void executeSave(true)}
                                className="min-h-[44px] touch-target-y rounded-full bg-warning px-4 text-xs font-semibold text-on-primary hover:bg-warning-hover"
                              >
                                Ya, arahkan ke host baru
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingHostConfirm(null);
                                  setErrorMessage('Perubahan koneksi Supabase dibatalkan.');
                                }}
                                className="min-h-[44px] touch-target-y rounded-full bg-surface-container-lowest px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 text-xs">
                        <div className="text-on-surface-subtle">
                          Migrasi skema tersedia di{' '}
                          <code className="font-mono font-semibold text-on-surface">
                            supabase/migrations/
                          </code>
                        </div>

                        {isSupabaseConfigured && !confirmingReset && (
                          <button
                            type="button"
                            onClick={() => setConfirmingReset(true)}
                            className="min-h-[38px] rounded-full px-3 text-xs font-semibold text-error hover:bg-error-container/50 hover:text-error-hover touch-target-y"
                          >
                            Putuskan & pakai mode lokal
                          </button>
                        )}
                      </div>

                      {confirmingReset && (
                        <div
                          role="alert"
                          className="bg-error-container px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <span className="text-xs font-medium text-error">
                            Putuskan koneksi cloud dan gunakan data lokal perangkat ini?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmingReset(false)}
                              className="min-h-[42px] touch-target-y rounded-full bg-surface-container-lowest px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={handleConfirmResetToSandbox}
                              className="min-h-[42px] touch-target-y rounded-full bg-error px-4 text-xs font-semibold text-on-primary hover:bg-error-hover"
                            >
                              Ya, putuskan
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>
              );
            })()}

            {/* Primary Save Bar */}
            <div className="bg-surface-container-low border border-outline-variant/80 rounded-[18px] px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-on-surface-subtle">
                {canEditLibraryProfile
                  ? 'Simpan perubahan profil perpustakaan dan koneksi database secara bersamaan.'
                  : 'Simpan perubahan koneksi database untuk akun Anda.'}
              </p>
              <button
                type="submit"
                disabled={savingSettings || (!canEditLibraryProfile && (!supabaseUrl.trim() || !supabaseKey.trim()))}
                className="btn-primary-tactile inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 px-6 text-sm font-semibold rounded-full disabled:opacity-[0.38] shrink-0"
              >
                <Save className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{savingSettings ? 'Menyimpan...' : 'Simpan pengaturan'}</span>
              </button>
            </div>
          </form>

          {/* 3. Team & Role Management */}
          {canManageRoles && (
            <section
              id="akses"
              className="scroll-mt-[152px] lg:scroll-mt-[84px] rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
                    <Users className="h-4 w-4 text-tertiary shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>Peran & permintaan akses</span>
                  </h2>
                  <p className="text-xs text-on-surface-subtle mt-0.5">
                    Atur izin anggota. Perubahan peran diproses langsung melalui server.
                  </p>
                </div>

                {accessRequests.length > 0 && (
                  <span className="rounded-[10px] bg-warning-container px-2.5 py-1 text-[11px] font-semibold text-on-warning-container">
                    {accessRequests.length} permintaan baru
                  </span>
                )}
              </div>

              {roleError && (
                <p
                  role="alert"
                  className="bg-error-container px-4 py-3 sm:px-5 text-xs font-medium text-error"
                >
                  {roleError}
                </p>
              )}
              {roleNotice && (
                <p
                  role="status"
                  className="bg-primary-container px-4 py-3 sm:px-5 text-xs font-medium text-on-primary-container"
                >
                  {roleNotice}
                </p>
              )}

              {accessRequests.length > 0 && (
                <div className="divide-y divide-outline-variant">
                  <div className="px-4 py-2.5 sm:px-5 text-xs font-semibold text-on-surface-variant">
                    Permintaan akses menunggu
                  </div>
                  {accessRequests.map((request) => (
                    <div
                      key={request.user_id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-on-surface">
                          {request.full_name}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          {request.email} ·{' '}
                          {new Date(request.requested_at).toLocaleString('id-ID')}
                        </p>
                      </div>
                      <span className="rounded-[10px] bg-warning-container px-2.5 py-1 text-[11px] font-semibold text-on-warning-container">
                        {request.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="divide-y divide-outline-variant">
                <div className="px-4 py-2.5 sm:px-5 text-xs font-semibold text-on-surface-variant">
                  Daftar akun & peran
                </div>
                {roleLoading ? (
                  <div
                    role="status"
                    aria-label="Memuat daftar akun dan peran"
                    className="divide-y divide-outline-variant"
                  >
                    {[1, 2].map((idx) => (
                      <div
                        key={`role-skeleton-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <Skeleton tone="strong" className="h-9 w-9 shrink-0 rounded-full" />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <Skeleton tone="strong" className="h-3.5 w-32 max-w-full rounded-full" />
                            <Skeleton className="h-3 w-44 max-w-full rounded-full" />
                          </div>
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <Skeleton className="h-10 w-32 flex-1 sm:flex-initial rounded-[14px]" />
                          <Skeleton tone="strong" className="h-10 w-24 shrink-0 rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : roleAssignments.length === 0 ? (
                  <p className="px-4 py-3.5 sm:px-5 text-xs text-on-surface-subtle">
                    {isSupabaseConfigured
                      ? 'Belum ada profil pengguna yang terdaftar.'
                      : 'Manajemen peran aktif setelah koneksi cloud Supabase terhubung.'}
                  </p>
                ) : (
                  roleAssignments.map((assignment) => {
                    const selectedRole =
                      roleSelections[assignment.user_id] ||
                      assignment.role_name ||
                      'Member';
                    return (
                      <div
                        key={assignment.user_id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tertiary-container text-xs font-semibold text-on-tertiary-container"
                            aria-hidden="true"
                          >
                            {getInitials(assignment.full_name, assignment.email)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-on-surface">
                              {assignment.full_name}
                            </p>
                            <p className="truncate text-[11px] text-on-surface-variant">
                              {assignment.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                          <RoleSelect
                            ariaLabel={`Peran ${assignment.email}`}
                            value={selectedRole}
                            options={roleOptions}
                            disabled={roleBusyUserId === assignment.user_id}
                            onChange={(nextRole) =>
                              setRoleSelections((current) => ({
                                ...current,
                                [assignment.user_id]: nextRole,
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void handleRoleChange(assignment.user_id)
                            }
                            disabled={
                              roleBusyUserId === assignment.user_id ||
                              selectedRole === assignment.role_name
                            }
                            className="btn-primary-tactile min-h-[44px] touch-target-y rounded-full px-4 text-xs font-semibold disabled:opacity-[0.38]"
                          >
                            {roleBusyUserId === assignment.user_id
                              ? 'Menyimpan...'
                              : 'Simpan'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* 4. System Updates & Device Notifications */}
          <section
            id="sistem"
            className="scroll-mt-[152px] lg:scroll-mt-[84px] bg-surface-container-lowest rounded-[18px] shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
          >
            {/* App Updates Header */}
            <div className="px-4 py-3.5 sm:px-5 sm:py-4">
              <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
                <RefreshCw className="w-4 h-4 text-peach shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>Pembaruan aplikasi</span>
              </h2>
              <p className="text-xs text-on-surface-subtle mt-0.5">
                Informasi rilis yang terpasang dan pemeriksaan versi terbaru.
              </p>
            </div>

            {/* Version Row */}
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

            {/* Update Check Action */}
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

            {/* Push Notifications Sibling Row */}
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
                        onClick={() => void handleDisablePush()}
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
                        onClick={() => void handleEnablePush()}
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
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
