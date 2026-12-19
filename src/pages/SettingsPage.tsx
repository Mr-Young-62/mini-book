import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  Building,
  Cloud,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Save,
  Users,
} from 'lucide-react';
import type { UpdaterApi } from '../hooks/useAppUpdater';
import {
  describeNotificationError,
  getPushSubscription,
  getVapidPublicKey,
  isAndroidPlatform,
  isIosDevice,
  isIosStandalone,
  isValidVapidPublicKey,
  isWebPushSupported,
  savePushSubscription,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/pushService';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';
import { LibrarySettings, UserRole } from '../types/library';
import { RoleOption } from '../components/RoleSelect';
import { useToast } from '../components/ToastProvider';
import {
  AccountBackupSection,
  BACKUP_SCHEDULE_OPTIONS,
} from '../components/settings/AccountBackupSection';
import {
  AccessRequest,
  RoleAccessSection,
  RoleAssignment,
} from '../components/settings/RoleAccessSection';
import { AppSystemSection } from '../components/settings/AppSystemSection';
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

const HIDE_DATABASE_CONNECTION_UI = true;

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
  const showRoleManagement = cloudMode && canManageRoles;
  const canEditLibraryProfile = !cloudMode || canManageRoles;

  const loadRoleManagement = useCallback(async () => {
    if (!supabase || !showRoleManagement) return;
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
  }, [showRoleManagement]);

  useEffect(() => {
    void loadRoleManagement();
  }, [loadRoleManagement]);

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
      setPushError(describeNotificationError(error));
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
      setPushError(describeNotificationError(error));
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
        notify({
          tone: 'success',
          title: configChanged
            ? 'Koneksi & pengaturan disimpan'
            : 'Profil perpustakaan disimpan',
        });
        setTimeout(() => setSaveSuccess(false), 3200);
      } catch (err: unknown) {
        if (!configChanged) throw err;
        const message =
          err instanceof Error ? err.message : 'kesalahan tidak dikenal';
        setErrorMessage(
          `Koneksi Supabase tersimpan, tetapi pengaturan perpustakaan belum tersimpan ke cloud (${message}). Masuk ulang lalu simpan lagi.`,
        );
      }
      if (configChanged) {
        onRefreshAppState();
      }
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
      ...(showRoleManagement ? [{ id: 'akses', href: '#akses', label: 'Peran & akses' }] : []),
      { id: 'sistem', href: '#sistem', label: 'Aplikasi & notifikasi' },
    ],
    [showRoleManagement],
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
          <AccountBackupSection
            cloudMode={cloudMode}
            showConnectionShortcut={!HIDE_DATABASE_CONNECTION_UI}
            userEmail={userEmail}
            userRole={userRole}
            canSignOut={Boolean(onSignOut)}
            confirmSignOut={confirmSignOut}
            signOutBusy={signOutBusy}
            localSummary={localSummary}
            backupBusy={backupBusy}
            backupError={backupError}
            backupScheduleFrequency={backupScheduleFrequency}
            confirmClearLocal={confirmClearLocal}
            restoreInputRef={restoreInputRef}
            onRequestSignOut={() => setConfirmSignOut(true)}
            onCancelSignOut={() => setConfirmSignOut(false)}
            onConfirmSignOut={() => void handleConfirmSignOut()}
            onScrollToConnection={() => scrollToSection('koneksi')}
            onDownloadBackup={() => void handleDownloadBackup()}
            onSaveCloudBackup={() => void handleSaveCloudBackup()}
            onRestoreFile={(event) => void handleRestoreFile(event)}
            onChangeBackupFrequency={(frequency) => {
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
            onRequestClearLocal={() => setConfirmClearLocal(true)}
            onCancelClearLocal={() => setConfirmClearLocal(false)}
            onConfirmClearLocal={handleConfirmClearLocal}
          />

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
                {HIDE_DATABASE_CONNECTION_UI
                  ? 'Simpan perubahan profil perpustakaan pada aplikasi.'
                  : canEditLibraryProfile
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

          {showRoleManagement && (
            <RoleAccessSection
              isSupabaseConfigured={isSupabaseConfigured}
              roleAssignments={roleAssignments}
              accessRequests={accessRequests}
              roleSelections={roleSelections}
              roleOptions={roleOptions}
              roleLoading={roleLoading}
              roleBusyUserId={roleBusyUserId}
              roleError={roleError}
              roleNotice={roleNotice}
              onChangeSelection={(userId, nextRole) =>
                setRoleSelections((current) => ({
                  ...current,
                  [userId]: nextRole,
                }))
              }
              onSaveRole={(userId) => void handleRoleChange(userId)}
            />
          )}

          <AppSystemSection
            updater={updater}
            pushSupported={pushSupported}
            pushConfigured={pushConfigured}
            pushSubscribed={pushSubscribed}
            pushBusy={pushBusy}
            pushError={pushError}
            iosBrowserHint={iosBrowserHint}
            onEnablePush={() => void handleEnablePush()}
            onDisablePush={() => void handleDisablePush()}
          />
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
