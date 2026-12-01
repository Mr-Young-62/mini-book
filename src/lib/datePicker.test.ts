import { describe, expect, it } from 'vitest';
import {
  buildCalendarMonthGrid,
  formatDisplayDateId,
  formatIsoDate,
  parseIsoDate,
  shiftCalendarMonth,
  stepCalendarDate,
} from './datePicker';

describe('datePicker utilities', () => {
  it('parses valid ISO dates and rejects invalid calendar dates', () => {
    expect(parseIsoDate('2026-12-01')).toEqual({ year: 2026, month: 11, day: 1 });
    expect(parseIsoDate('2024-02-29')).toEqual({ year: 2024, month: 1, day: 29 });
    expect(parseIsoDate('2025-02-29')).toBeNull();
    expect(parseIsoDate('invalid')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('formats ISO and Indonesian display dates cleanly', () => {
    expect(formatIsoDate(2026, 0, 5)).toBe('2026-01-05');
    expect(formatDisplayDateId('2026-12-01')).toBe('01 Des 2026');
    expect(formatDisplayDateId('')).toBe('Pilih tanggal');
  });

  it('shifts calendar months across year boundaries', () => {
    expect(shiftCalendarMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftCalendarMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
  });

  it('builds Monday-first month grids with accurate leading and trailing days', () => {
    // December 2026 starts on Tuesday (offset 1 from Monday) and has 31 days
    const dec2026 = buildCalendarMonthGrid(2026, 11);
    expect(dec2026).toHaveLength(35);
    expect(dec2026[0]).toEqual({ iso: '2026-11-30', day: 30, inCurrentMonth: false });
    expect(dec2026[1]).toEqual({ iso: '2026-12-01', day: 1, inCurrentMonth: true });
    expect(dec2026[31]).toEqual({ iso: '2026-12-31', day: 31, inCurrentMonth: true });
    expect(dec2026[34]).toEqual({ iso: '2027-01-03', day: 3, inCurrentMonth: false });

    // Leap-year February 2024 starts on Thursday (offset 3) and has 29 days
    const feb2024 = buildCalendarMonthGrid(2024, 1);
    expect(feb2024.filter((cell) => cell.inCurrentMonth)).toHaveLength(29);
    expect(feb2024[3 + 28]).toEqual({ iso: '2024-02-29', day: 29, inCurrentMonth: true });
  });

  it('steps calendar dates across month/year boundaries and respects min/max bounds', () => {
    expect(stepCalendarDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(stepCalendarDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(stepCalendarDate('2026-12-01', 7)).toBe('2026-12-08');
    expect(stepCalendarDate('2026-12-01', -7)).toBe('2026-11-24');

    expect(stepCalendarDate('2026-12-01', -1, '2026-12-01')).toBeNull();
    expect(stepCalendarDate('2026-12-10', 1, '2026-12-01', '2026-12-10')).toBeNull();
    expect(stepCalendarDate('2026-12-09', 1, '2026-12-01', '2026-12-10')).toBe('2026-12-10');
    expect(stepCalendarDate('invalid', 1)).toBeNull();
  });
});
