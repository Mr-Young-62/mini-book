import { saveBackupToSupabase } from './cloudBackup';
import { buildLocalBackupPayload } from './localBackup';
import { LibraryService } from '../services/libraryService';
import { LoanService } from '../services/loanService';

export const BACKUP_SCHEDULE_KEY = 'meeliefont_backup_schedule';

export const BACKUP_FREQUENCIES = ['off', 'daily', 'weekly', 'monthly'] as const;
export type BackupFrequency = (typeof BACKUP_FREQUENCIES)[number];

export interface BackupSchedule {
  frequency: BackupFrequency;
  lastRunAt: string | null;
}

export const DEFAULT_BACKUP_SCHEDULE: BackupSchedule = { frequency: 'off', lastRunAt: null };

const PERIOD_MS: Record<Exclude<BackupFrequency, 'off'>, number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
};

let scheduledBackupRunning = false;

function isBackupFrequency(value: unknown): value is BackupFrequency {
  return typeof value === 'string' && (BACKUP_FREQUENCIES as readonly string[]).includes(value);
}

export function normalizeBackupSchedule(raw: unknown): BackupSchedule {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_BACKUP_SCHEDULE };
  const record = raw as Record<string, unknown>;
  return {
    frequency: isBackupFrequency(record.frequency) ? record.frequency : 'off',
    lastRunAt: typeof record.lastRunAt === 'string' ? record.lastRunAt : null,
  };
}

export function isScheduledBackupDue(schedule: BackupSchedule, now = new Date()): boolean {
  if (schedule.frequency === 'off') return false;
  if (!schedule.lastRunAt) return true;

  const lastRunAtMs = Date.parse(schedule.lastRunAt);
  if (!Number.isFinite(lastRunAtMs)) return true;

  return now.getTime() - lastRunAtMs >= PERIOD_MS[schedule.frequency];
}

export function readBackupSchedule(storage?: Pick<Storage, 'getItem'>): BackupSchedule {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return { ...DEFAULT_BACKUP_SCHEDULE };
    const raw = store.getItem(BACKUP_SCHEDULE_KEY);
    if (!raw) return { ...DEFAULT_BACKUP_SCHEDULE };
    return normalizeBackupSchedule(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_BACKUP_SCHEDULE };
  }
}

export function writeBackupSchedule(
  schedule: BackupSchedule,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    store.setItem(BACKUP_SCHEDULE_KEY, JSON.stringify(normalizeBackupSchedule(schedule)));
  } catch {
    // schedule persistence is best-effort
  }
}

export function setBackupScheduleFrequency(frequency: BackupFrequency): BackupSchedule {
  const next = { ...readBackupSchedule(), frequency };
  writeBackupSchedule(next);
  return next;
}

/** Run one scheduled backup when due. App-level only: runs while app is open + logged in. */
export async function runScheduledCloudBackupIfDue(): Promise<boolean> {
  if (scheduledBackupRunning) return false;

  const schedule = readBackupSchedule();
  if (!isScheduledBackupDue(schedule)) return false;

  scheduledBackupRunning = true;
  try {
    const [books, loanResult] = await Promise.all([
      LibraryService.getAllBooks(),
      LoanService.getLoans(),
    ]);
    const payload = buildLocalBackupPayload({
      books,
      loans: loanResult.loans,
      settings: LibraryService.getSettings(),
    });

    await saveBackupToSupabase(payload); // uses shared `supabase`; auth + RLS enforced server-side
    writeBackupSchedule({ ...schedule, lastRunAt: new Date().toISOString() });
    return true;
  } finally {
    scheduledBackupRunning = false;
  }
}
