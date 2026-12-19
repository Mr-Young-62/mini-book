import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  QrCode,
  Library,
  Settings as SettingsIcon,
  LogOut,
  Home,
  BookOpen,
  BarChart3,
  CalendarClock,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { BrandSymbol } from '../components/BrandMark';
import { UserRole } from '../types/library';
import { roleLabel } from '../lib/userRole';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface MainLayoutProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  userRole: UserRole;
  cloudMode: boolean;
  overdueCount?: number;
  onSignOut?: () => void;
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  currentTab,
  onSelectTab,
  userRole,
  cloudMode,
  overdueCount = 0,
  onSignOut,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navCompact, setNavCompact] = useState(false);
  const [navSlideTick, setNavSlideTick] = useState(0);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const lastScrollYRef = useRef(0);
  const navCompactRef = useRef(false);
  const signOutDialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open: confirmSignOutOpen,
    onClose: () => setConfirmSignOutOpen(false),
    dialogRef: signOutDialogRef,
  });

  const updateNavCompact = (next: boolean) => {
    if (navCompactRef.current === next) return;
    navCompactRef.current = next;
    setNavCompact(next);
  };

  useEffect(() => {
    updateNavCompact(false);
  }, [currentTab]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mobileMedia = window.matchMedia('(max-width: 900px)');
    let rafId: number | null = null;
    let listening = false;

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const y = window.scrollY;
        const delta = y - lastScrollYRef.current;
        if (y < 24) {
          updateNavCompact(false);
        } else if (delta > 6 && y > 72) {
          updateNavCompact(true);
        } else if (delta < -6) {
          updateNavCompact(false);
        }
        lastScrollYRef.current = y;
      });
    };

    const syncListener = () => {
      if (mobileMedia.matches && !listening) {
        lastScrollYRef.current = window.scrollY;
        window.addEventListener('scroll', handleScroll, { passive: true });
        listening = true;
      } else if (!mobileMedia.matches && listening) {
        window.removeEventListener('scroll', handleScroll);
        listening = false;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        updateNavCompact(false);
      }
    };

    syncListener();
    mobileMedia.addEventListener('change', syncListener);
    return () => {
      mobileMedia.removeEventListener('change', syncListener);
      if (listening) {
        window.removeEventListener('scroll', handleScroll);
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const handleMobileTabSelect = (tabId: string) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
    } catch {
      /* ignore unsupported vibration */
    }
    if (tabId !== currentTab && tabId !== 'scanner') {
      setNavSlideTick((prev) => prev + 1);
    }
    onSelectTab(tabId);
  };

  const primaryNavItems = [
    { id: 'dashboard', label: 'Beranda', mobileLabel: 'Beranda', icon: Home, roles: ['Owner', 'Administrator', 'Librarian', 'Member'] },
    { id: 'books', label: 'Rak Buku', mobileLabel: 'Rak', icon: Library, roles: ['Owner', 'Administrator', 'Librarian', 'Member'] },
    { id: 'loans', label: 'Pinjaman', mobileLabel: 'Pinjaman', icon: CalendarClock, roles: ['Owner', 'Administrator', 'Librarian', 'Member'] },
    { id: 'scanner', label: 'Pindai ISBN', mobileLabel: 'Pindai', icon: QrCode, roles: ['Owner', 'Administrator', 'Librarian', 'Member'] },
    { id: 'reports', label: 'Laporan', mobileLabel: 'Laporan', icon: BarChart3, roles: ['Owner', 'Administrator', 'Librarian'] },
  ];

  const canAccessSettings = true;
  const canAccessReports = userRole === 'Owner' || userRole === 'Administrator' || userRole === 'Librarian';
  const visiblePrimaryNav = primaryNavItems.filter((item) => item.roles.includes(userRole));

  const byId = new Map(visiblePrimaryNav.map((item) => [item.id, item]));
  const settingsItem = {
    id: 'settings',
    label: 'Pengaturan',
    mobileLabel: 'Atur',
    icon: SettingsIcon,
    roles: ['Owner', 'Administrator', 'Librarian', 'Member'],
  };

  const mobileNavItems = (
    canAccessSettings
      ? [byId.get('dashboard'), byId.get('books'), byId.get('scanner'), byId.get('loans'), settingsItem]
      : canAccessReports
      ? [byId.get('dashboard'), byId.get('books'), byId.get('scanner'), byId.get('loans'), byId.get('reports')]
      : [byId.get('dashboard'), byId.get('books'), byId.get('scanner'), byId.get('loans')]
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="app-shell">
      <aside className={`sidebar-panel ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div>
          <div className="sidebar-top-row">
            <button
              onClick={() => onSelectTab('dashboard')}
              className="brand-logo"
              type="button"
              aria-label="Beranda MeelieFont"
              title="MeelieFont"
            >
              <span className="brand-mark" aria-hidden="true">
                <BrandSymbol className="w-[18px] h-[18px]" />
              </span>
              <span className="brand-text-group">
                <span className="brand-text">MEELIEFONT</span>
                <span className="brand-subtext">Perpustakaan Mini</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="sidebar-collapse-btn"
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? 'Lebarkan bilah samping' : 'Kecilkan bilah samping'}
              title={sidebarCollapsed ? 'Lebarkan bilah samping' : 'Kecilkan bilah samping'}
            >
              {sidebarCollapsed
                ? <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                : <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />}
            </button>
          </div>

          <div className="sidebar-menu-label">Menu</div>

          <nav className="sidebar-nav" aria-label="Navigasi utama">
            {visiblePrimaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => onSelectTab(item.id)}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="relative nav-item-icon" aria-hidden="true">
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
                    {item.id === 'loans' && overdueCount > 0 && (
                    sidebarCollapsed ? (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-warning" />
                    ) : null
                  )}
                  </span>
                  <span className="nav-item-label reserve-bold" data-label={item.label}>
                    {item.label}
                  </span>
                  {item.id === 'loans' && overdueCount > 0 && !sidebarCollapsed && (
                    <span className="ml-auto rounded-full bg-warning px-2 py-0.5 text-[11px] font-bold text-on-primary tabular-nums">
                      {overdueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {(canAccessSettings || (cloudMode && onSignOut)) && (
          <div className="sidebar-bottom">
            {canAccessSettings && (
              <button
                type="button"
                aria-label="Pengaturan"
                aria-current={currentTab === 'settings' ? 'page' : undefined}
                title={sidebarCollapsed ? 'Pengaturan' : undefined}
                onClick={() => onSelectTab('settings')}
                className={`nav-item ${currentTab === 'settings' ? 'active' : ''}`}
              >
                <span className="nav-item-icon" aria-hidden="true">
                  <SettingsIcon className="w-4 h-4" strokeWidth={1.5} />
                </span>
                <span className="nav-item-label reserve-bold" data-label="Pengaturan">
                  Pengaturan
                </span>
              </button>
            )}
            {cloudMode && onSignOut && (
              <button
                type="button"
                aria-label="Keluar"
                title={sidebarCollapsed ? 'Keluar' : undefined}
                className="nav-item"
                onClick={() => setConfirmSignOutOpen(true)}
              >
                <span className="nav-item-icon" aria-hidden="true">
                  <LogOut className="w-4 h-4" strokeWidth={1.5} />
                </span>
                <span className="nav-item-label reserve-bold" data-label="Keluar">
                  Keluar
                </span>
              </button>
            )}
          </div>
        )}
      </aside>

      <div className="main-panel">
        <header className="main-header">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="mobile-brand"
            aria-label="Beranda MeelieFont"
          >
            <span className="brand-mark" aria-hidden="true">
              <BrandSymbol className="w-[18px] h-[18px]" />
            </span>
            <span className="brand-text">MEELIEFONT</span>
          </button>

          <div className="header-actions">
            {canAccessReports && canAccessSettings && (
              <button
                type="button"
                onClick={() => onSelectTab('reports')}
                aria-label="Laporan"
                className={`touch-target tablet-mobile-only min-h-[46px] items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold ${
                  currentTab === 'reports'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest shadow-[0_1px_2px_rgba(74,56,38,0.06)] text-on-surface hover:bg-surface-container-high'
                }`}
              >
                <BarChart3 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Laporan</span>
              </button>
            )}
            <span className="hidden sm:inline-flex items-center rounded-full bg-white/90 shadow-[0_1px_2px_rgba(74,56,38,0.04)] px-4 py-2 text-xs font-medium text-on-surface-body">
              {roleLabel[userRole]}
            </span>
            {cloudMode && onSignOut && (
              <button
                type="button"
                aria-label="Keluar"
                className="scan-button sign-out-btn tablet-mobile-only min-w-[46px]"
                onClick={() => setConfirmSignOutOpen(true)}
              >
                <LogOut className="w-[18px] h-[18px] sm:hidden" strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            )}
          </div>
        </header>

        <main className="content-shell">
          <div key={currentTab} className="tab-view-transition">
            {children}
          </div>
        </main>
      </div>

      <nav
        className={`mobile-bottom-nav ${navCompact ? 'is-compact' : ''}`}
        aria-label="Navigasi mobile"
      >
        <div
          className="mobile-bottom-track"
          style={
            {
              '--tab-count': mobileNavItems.length,
              '--active-index': Math.max(
                0,
                mobileNavItems.findIndex((item) => item.id === currentTab),
              ),
            } as React.CSSProperties
          }
        >
          <span
            aria-hidden="true"
            className={`mobile-nav-indicator ${
              currentTab !== 'scanner' &&
              mobileNavItems.some((item) => item.id === currentTab)
                ? ''
                : 'is-hidden'
            }`}
          >
            <span
              key={navSlideTick}
              className={navSlideTick > 0 ? 'mobile-nav-indicator-fill is-stretching' : 'mobile-nav-indicator-fill'}
            />
          </span>
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            const isCenter = item.id === 'scanner';

            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleMobileTabSelect(item.id)}
                className={`mobile-bottom-tab ${isCenter ? 'is-center' : ''} ${
                  isActive ? 'active' : ''
                }`}
              >
                <span className="relative mobile-tab-icon-wrap" aria-hidden="true">
                  {isCenter ? (
                    <span className="mobile-scan-badge">
                      <Icon
                        className="w-[22px] h-[22px]"
                        strokeWidth={isActive ? 2 : 1.75}
                      />
                    </span>
                  ) : (
                    <>
                      <Icon
                        className="w-[22px] h-[22px]"
                        strokeWidth={isActive ? 2 : 1.5}
                      />
                      {item.id === 'loans' && overdueCount > 0 && (
                        <span className="absolute -right-2 -top-1.5 min-w-[16px] h-4 rounded-full bg-warning px-1 text-[10px] font-bold text-on-primary tabular-nums flex items-center justify-center">
                          {overdueCount > 9 ? '9+' : overdueCount}
                        </span>
                      )}
                    </>
                  )}
                </span>
                {!isCenter && (
                  <span className="mobile-bottom-label">{item.mobileLabel}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {confirmSignOutOpen &&
        onSignOut &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sign-out-dialog-title"
            onClick={() => setConfirmSignOutOpen(false)}
            className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 modal-backdrop-enter"
          >
            <div
              ref={signOutDialogRef}
              tabIndex={-1}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-sm rounded-t-[24px] sm:rounded-[20px] bg-surface-container-lowest p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 shadow-xl modal-sheet-enter focus:outline-none"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="sign-out-dialog-title"
                    className="text-base font-bold text-on-surface"
                  >
                    Keluar dari akun?
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                    Sesi akun Anda pada perangkat ini akan diakhiri.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Batal keluar"
                  onClick={() => setConfirmSignOutOpen(false)}
                  className="inline-flex h-10 w-10 touch-target shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  data-dialog-initial-focus=""
                  onClick={() => setConfirmSignOutOpen(false)}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-surface-container px-5 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmSignOutOpen(false);
                    onSignOut();
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-error px-5 text-xs font-semibold text-on-primary hover:bg-error-hover"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Ya, keluar</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
