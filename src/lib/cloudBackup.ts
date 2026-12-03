import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getSupabaseErrorMessage } from './errorMessage';
import {
  parseAndValidateLocalBackup,
  type LocalBackupData,
} from './localBackup';

export const CLOUD_BACKUP_TABLE = 'backups';

export interface CloudBackupRow {
  id: string;
  owner_id: string;
  schema_version: number;
  data: LocalBackupData;
  created_at: string;
}

export interface CloudBackupRestoreResult {
  backup: LocalBackupData;
  row: CloudBackupRow;
}

function getClient(client?: SupabaseClient | null): SupabaseClient {
  const sb = client ?? supabase;
  if (!sb) {
    throw new Error('Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY, lalu build ulang.');
  }
  return sb;
}

async function requireUserId(client: SupabaseClient): Promise<string> {
  const { data, error } = await client.auth.getUser();
  if (error) {
    throw new Error(getSupabaseErrorMessage(error, 'Gagal memverifikasi sesi login.'));
  }
  const userId = data.user?.id;
  if (!userId) {
    throw new Error('Login Supabase diperlukan untuk backup cloud.');
  }
  return userId;
}

function validateBackupData(data: LocalBackupData): LocalBackupData {
  const parsed = parseAndValidateLocalBackup(JSON.stringify(data));
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.data;
}

/** Save a sanitized backup payload to Supabase. Requires authenticated user; RLS enforces ownership. */
export async function saveBackupToSupabase(
  data: LocalBackupData,
  client?: SupabaseClient | null,
): Promise<CloudBackupRow> {
  const sb = getClient(client);
  const ownerId = await requireUserId(sb);
  const payload = validateBackupData(data);

  const { data: inserted, error } = await sb
    .from(CLOUD_BACKUP_TABLE)
    .insert({
      owner_id: ownerId,
      app: 'MeelieFont',
      schema_version: payload.schemaVersion,
      data: payload,
    })
    .select('id, owner_id, schema_version, data, created_at')
    .single();

  if (error) {
    throw new Error(getSupabaseErrorMessage(error, 'Gagal menyimpan backup cloud.'));
  }
  if (!inserted) {
    throw new Error('Backup cloud tersimpan tapi respons kosong.');
  }

  return inserted as CloudBackupRow;
}

/** Load newest own backup. RLS also enforces owner-only access. */
export async function loadLatestCloudBackup(
  client?: SupabaseClient | null,
): Promise<CloudBackupRestoreResult | null> {
  const sb = getClient(client);
  const ownerId = await requireUserId(sb);

  const { data, error } = await sb
    .from(CLOUD_BACKUP_TABLE)
    .select('id, owner_id, schema_version, data, created_at')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(getSupabaseErrorMessage(error, 'Gagal membaca backup cloud.'));
  }
  if (!data) return null;

  const raw = typeof data.data === 'string' ? data.data : JSON.stringify(data.data);
  const parsed = parseAndValidateLocalBackup(raw);
  if (!parsed.ok) {
    throw new Error(`Backup cloud tidak valid: ${parsed.error}`);
  }

  return { backup: parsed.data, row: data as CloudBackupRow };
}

/** Delete own cloud backup. RLS enforces owner-only deletion. */
export async function deleteCloudBackup(
  backupId: string,
  client?: SupabaseClient | null,
): Promise<void> {
  const sb = getClient(client);
  await requireUserId(sb);
  const id = backupId.trim();
  if (!id) throw new Error('ID backup kosong.');

  const { error } = await sb.from(CLOUD_BACKUP_TABLE).delete().eq('id', id);
  if (error) {
    throw new Error(getSupabaseErrorMessage(error, 'Gagal menghapus backup cloud.'));
  }
}
