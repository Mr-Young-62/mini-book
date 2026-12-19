import React from 'react';
import { Users } from 'lucide-react';
import type { UserRole } from '../../types/library';
import { RoleOption, RoleSelect } from '../RoleSelect';
import { Skeleton } from '../Skeleton';
import { getInitials } from './AccountBackupSection';

export interface RoleAssignment {
  user_id: string;
  full_name: string;
  email: string;
  role_name: UserRole | null;
}

export interface AccessRequest {
  user_id: string;
  full_name: string;
  email: string;
  requested_at: string;
  status: string;
}

interface RoleAccessSectionProps {
  isSupabaseConfigured: boolean;
  roleAssignments: readonly RoleAssignment[];
  accessRequests: readonly AccessRequest[];
  roleSelections: Record<string, UserRole>;
  roleOptions: readonly RoleOption[];
  roleLoading: boolean;
  roleBusyUserId: string | null;
  roleError: string | null;
  roleNotice: string | null;
  onChangeSelection: (userId: string, role: UserRole) => void;
  onSaveRole: (userId: string) => void;
}

export const RoleAccessSection: React.FC<RoleAccessSectionProps> = ({
  isSupabaseConfigured,
  roleAssignments,
  accessRequests,
  roleSelections,
  roleOptions,
  roleLoading,
  roleBusyUserId,
  roleError,
  roleNotice,
  onChangeSelection,
  onSaveRole,
}) => (
  <section
    id="akses"
    className="scroll-mt-[152px] lg:scroll-mt-[84px] rounded-[18px] bg-surface-container-lowest shadow-[0_1px_3px_rgba(74,56,38,0.04)] overflow-hidden divide-y divide-outline-variant"
  >
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
      <div>
        <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-on-surface">
          <Users className="h-4 w-4 text-tertiary shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span>Peran &amp; permintaan akses</span>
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
        Daftar akun &amp; peran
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
                  onChange={(nextRole) => onChangeSelection(assignment.user_id, nextRole)}
                />
                <button
                  type="button"
                  onClick={() => onSaveRole(assignment.user_id)}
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
);
