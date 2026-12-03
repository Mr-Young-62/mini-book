import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { saveBackupToSupabase } from './cloudBackup';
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
});
