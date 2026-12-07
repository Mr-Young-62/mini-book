import { describe, expect, it } from 'vitest';
import {
  BACKUP_SCHEDULE_KEY,
  DEFAULT_BACKUP_SCHEDULE,
  isScheduledBackupDue,
  normalizeBackupSchedule,
  readBackupSchedule,
} from './cloudBackupScheduler';

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) { return store.get(key) ?? null; },
    setItem(key: string, value: string) { store.set(key, value); },
    raw: store,
  };
}

describe('cloudBackupScheduler', () => {
  it('normalizes invalid schedule to nonactive/off', () => {
    expect(normalizeBackupSchedule(null)).toEqual(DEFAULT_BACKUP_SCHEDULE);
    expect(normalizeBackupSchedule({ frequency: 'hourly', lastRunAt: 3 })).toEqual({
      frequency: 'off',
      lastRunAt: null,
    });
    expect(DEFAULT_BACKUP_SCHEDULE.frequency).toBe('off');
  });

  it('supports off/daily/weekly/monthly and returns due when no last run', () => {
    expect(isScheduledBackupDue({ frequency: 'off', lastRunAt: null })).toBe(false);
    expect(isScheduledBackupDue({ frequency: 'daily', lastRunAt: null })).toBe(true);
    expect(isScheduledBackupDue({ frequency: 'weekly', lastRunAt: null })).toBe(true);
    expect(isScheduledBackupDue({ frequency: 'monthly', lastRunAt: null })).toBe(true);
  });

  it('checks elapsed period since last successful backup', () => {
    const now = new Date('2026-12-07T12:00:00.000Z');
    expect(isScheduledBackupDue({ frequency: 'daily', lastRunAt: '2026-12-06T12:00:00.000Z' }, now)).toBe(true);
    expect(isScheduledBackupDue({ frequency: 'daily', lastRunAt: '2026-12-07T11:00:00.000Z' }, now)).toBe(false);
    expect(isScheduledBackupDue({ frequency: 'weekly', lastRunAt: '2026-11-30T12:00:00.000Z' }, now)).toBe(true);
    expect(isScheduledBackupDue({ frequency: 'monthly', lastRunAt: '2026-11-07T12:00:00.000Z' }, now)).toBe(true);
  });

  it('reads valid persisted schedule and falls back safely', () => {
    const storage = memoryStorage();
    expect(readBackupSchedule(storage)).toEqual(DEFAULT_BACKUP_SCHEDULE);
    storage.raw.set(BACKUP_SCHEDULE_KEY, JSON.stringify({ frequency: 'weekly', lastRunAt: '2026-12-01T00:00:00Z' }));
    expect(readBackupSchedule(storage)).toEqual({ frequency: 'weekly', lastRunAt: '2026-12-01T00:00:00Z' });
    storage.raw.set(BACKUP_SCHEDULE_KEY, '{broken');
    expect(readBackupSchedule(storage)).toEqual(DEFAULT_BACKUP_SCHEDULE);
  });
});
