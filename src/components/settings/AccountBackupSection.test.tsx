// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountBackupSection } from './AccountBackupSection';

beforeEach(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  }
});

afterEach(() => {
  cleanup();
});

const baseProps = {
  cloudMode: false,
  showConnectionShortcut: false,
  userEmail: null,
  userRole: 'Administrator' as const,
  canSignOut: false,
  confirmSignOut: false,
  signOutBusy: false,
  localSummary: { bookCount: 4, loanCount: 2, approxBytes: 4096 },
  backupBusy: false,
  backupError: null,
  backupScheduleFrequency: 'off' as const,
  confirmClearLocal: false,
  restoreInputRef: createRef<HTMLInputElement>(),
  onRequestSignOut: vi.fn(),
  onCancelSignOut: vi.fn(),
  onConfirmSignOut: vi.fn(),
  onScrollToConnection: vi.fn(),
  onDownloadBackup: vi.fn(),
  onSaveCloudBackup: vi.fn(),
  onRestoreFile: vi.fn(),
  onChangeBackupFrequency: vi.fn(),
  onRequestClearLocal: vi.fn(),
  onCancelClearLocal: vi.fn(),
  onConfirmClearLocal: vi.fn(),
};

describe('AccountBackupSection', () => {
  it('shows local storage counts and requires confirmation before clearing local data', () => {
    const onRequestClearLocal = vi.fn();
    const { rerender } = render(
      <AccountBackupSection {...baseProps} onRequestClearLocal={onRequestClearLocal} />,
    );

    expect(screen.getByText('4 buku')).toBeInTheDocument();
    expect(screen.getByText('2 pinjaman')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Hapus data lokal/i }));
    expect(onRequestClearLocal).toHaveBeenCalledTimes(1);

    const onConfirmClearLocal = vi.fn();
    rerender(
      <AccountBackupSection
        {...baseProps}
        confirmClearLocal={true}
        onConfirmClearLocal={onConfirmClearLocal}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Ya, hapus/i }));
    expect(onConfirmClearLocal).toHaveBeenCalledTimes(1);
  });

  it('displays backup error banner and cloud auto-backup controls in Cloud mode', () => {
    const onSaveCloudBackup = vi.fn();
    render(
      <AccountBackupSection
        {...baseProps}
        cloudMode={true}
        canSignOut={true}
        userEmail="admin@example.com"
        backupError="Berkas cadangan rusak."
        backupScheduleFrequency="daily"
        onSaveCloudBackup={onSaveCloudBackup}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Berkas cadangan rusak.');
    expect(screen.getByRole('button', { name: /Simpan backup ke Supabase/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Jadwal cadangan otomatis')).toBeInTheDocument();
    expect(screen.getAllByText('Harian').length).toBeGreaterThan(0);
  });
});
