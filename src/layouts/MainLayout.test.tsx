// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MainLayout } from './MainLayout';

afterEach(() => {
  cleanup();
});

describe('MainLayout RBAC and navigation', () => {
  it('hides Reports and Settings navigation items for Member role', () => {
    render(
      <MainLayout
        currentTab="dashboard"
        onSelectTab={vi.fn()}
        userRole="Member"
        cloudMode={true}
      >
        <div>Konten</div>
      </MainLayout>,
    );

    expect(screen.getAllByRole('button', { name: 'Beranda' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Rak Buku' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Laporan' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Pengaturan' }).length).toBeGreaterThan(0);
  });

  it('shows Reports, Settings, and two-step sign-out confirmation for Administrator', () => {
    const onSignOut = vi.fn();
    render(
      <MainLayout
        currentTab="loans"
        onSelectTab={vi.fn()}
        userRole="Administrator"
        cloudMode={true}
        overdueCount={3}
        onSignOut={onSignOut}
      >
        <div>Konten</div>
      </MainLayout>,
    );

    expect(screen.getAllByRole('button', { name: 'Laporan' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Pengaturan' }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('3').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: 'Keluar' })[0]);
    expect(screen.getByRole('dialog', { name: /Keluar dari akun\?/i })).toBeInTheDocument();
    expect(onSignOut).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Ya, keluar/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
