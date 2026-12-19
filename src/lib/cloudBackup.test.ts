import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  deleteCloudBackup,
  loadLatestCloudBackup,
  saveBackupToSupabase,
} from './cloudBackup';
import type { LocalBackupData } from './localBackup';

const sampleBackup: LocalBackupData = {
  schemaVersion: 1,
  exportedAt: '2026-12-03T00:00:00.000Z',
  app: 'MeelieFont',
  library_info: {
    name: 'Perpustakaan MeelieFont',
    code: 'RDW-01',
    address: '',
    phone: '',
    email: '',
    currency: 'IDR',
  },
  books: [],
  loans: [],
};

describe('cloudBackup', () => {
  it('saves sanitized backup for authenticated owner without credentials', async () => {
    const single = vi.fn().mockResolvedValue({
      data: { id: 'b1', owner_id: 'user-1', schema_version: 1, data: sampleBackup, created_at: '2026-12-03T00:00:00Z' },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    const client = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }) },
      from,
    } as unknown as SupabaseClient;

    const row = await saveBackupToSupabase(sampleBackup, client);

    expect(from).toHaveBeenCalledWith('backups');
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      owner_id: 'user-1',
      app: 'MeelieFont',
      schema_version: 1,
    }));
    const insertedArg = insert.mock.calls[0][0] as { data: Record<string, unknown> };
    expect(insertedArg.data).not.toHaveProperty('owner_id');
    expect(JSON.stringify(insertedArg)).not.toContain('service_role');
    expect(row.id).toBe('b1');
  });

  it('requires authenticated user', async () => {
    const client = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
      from: vi.fn(),
    } as unknown as SupabaseClient;

    await expect(saveBackupToSupabase(sampleBackup, client)).rejects.toThrow(/Login Supabase/);
    expect(client.from).not.toHaveBeenCalled();
  });

  it('loads and validates the latest cloud backup, returning null when none exists', async () => {
    const maybeSingle = vi.fn().mockResolvedValueOnce({
      data: {
        id: 'b-latest',
        owner_id: 'user-1',
        schema_version: 1,
        data: sampleBackup,
        created_at: '2026-12-04T00:00:00Z',
      },
      error: null,
    }).mockResolvedValueOnce({
      data: null,
      error: null,
    });
    const limit = vi.fn().mockReturnValue({ maybeSingle });
    const order = vi.fn().mockReturnValue({ limit });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    const client = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }) },
      from: vi.fn().mockReturnValue({ select }),
    } as unknown as SupabaseClient;

    const restored = await loadLatestCloudBackup(client);
    expect(restored?.row.id).toBe('b-latest');
    expect(restored?.backup.schemaVersion).toBe(1);

    const empty = await loadLatestCloudBackup(client);
    expect(empty).toBeNull();
  });

  it('rejects corrupted or incompatible cloud backup payloads and empty delete IDs', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'b-bad',
        owner_id: 'user-1',
        schema_version: 99,
        data: { schemaVersion: 99, books: [], loans: [] },
        created_at: '2026-12-04T00:00:00Z',
      },
      error: null,
    });
    const limit = vi.fn().mockReturnValue({ maybeSingle });
    const order = vi.fn().mockReturnValue({ limit });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    const delEq = vi.fn().mockResolvedValue({ error: null });
    const del = vi.fn().mockReturnValue({ eq: delEq });
    const client = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }) },
      from: vi.fn((table: string) => ({ select, delete: del, table })),
    } as unknown as SupabaseClient;

    await expect(loadLatestCloudBackup(client)).rejects.toThrow(/Backup cloud tidak valid/);
    await expect(deleteCloudBackup('   ', client)).rejects.toThrow(/ID backup kosong/);
    await deleteCloudBackup('b-bad', client);
    expect(delEq).toHaveBeenCalledWith('id', 'b-bad');
  });
});
