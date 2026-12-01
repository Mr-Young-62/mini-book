export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const SHORT_MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const WEEKDAY_LABELS_ID = [
  'Sen',
  'Sel',
  'Rab',
  'Kam',
  'Jum',
  'Sab',
  'Min',
] as const;

export interface ParsedIsoDate {
  year: number;
  month: number; // 0-based (0..11)
  day: number;
}

export interface CalendarDayCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(iso?: string): ParsedIsoDate | null {
  if (!iso) return null;
  const trimmed = iso.trim().slice(0, 10);
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  const check = new Date(year, month, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month ||
    check.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function formatIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDateId(iso?: string, fallback = 'Pilih tanggal'): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return fallback;
  const dayStr = String(parsed.day).padStart(2, '0');
  return `${dayStr} ${SHORT_MONTH_NAMES_ID[parsed.month]} ${parsed.year}`;
}

export function shiftCalendarMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const shifted = new Date(year, month + delta, 1);
  return {
    year: shifted.getFullYear(),
    month: shifted.getMonth(),
  };
}

/**
 * Builds a Monday-first calendar grid (35 or 42 cells) for the given 0-based month.
 */
export function buildCalendarMonthGrid(
  year: number,
  month: number,
): CalendarDayCell[] {
  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const mondayOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const totalCells = mondayOffset + daysInMonth > 35 ? 42 : 35;

  const prev = shiftCalendarMonth(year, month, -1);
  const daysInPrevMonth = new Date(prev.year, prev.month + 1, 0).getDate();
  const next = shiftCalendarMonth(year, month, 1);

  const cells: CalendarDayCell[] = [];

  for (let i = mondayOffset - 1; i >= 0; i -= 1) {
    const day = daysInPrevMonth - i;
    cells.push({
      iso: formatIsoDate(prev.year, prev.month, day),
      day,
      inCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      iso: formatIsoDate(year, month, day),
      day,
      inCurrentMonth: true,
    });
  }

  let nextDay = 1;
  while (cells.length < totalCells) {
    cells.push({
      iso: formatIsoDate(next.year, next.month, nextDay),
      day: nextDay,
      inCurrentMonth: false,
    });
    nextDay += 1;
  }

  return cells;
}

/**
 * Steps an ISO calendar date by `deltaDays`, returning null if invalid or outside bounds.
 */
export function stepCalendarDate(
  currentIso: string,
  deltaDays: number,
  minDate?: string,
  maxDate?: string,
): string | null {
  const parsed = parseIsoDate(currentIso);
  if (!parsed) return null;

  const shifted = new Date(parsed.year, parsed.month, parsed.day + deltaDays);
  const nextIso = formatIsoDate(
    shifted.getFullYear(),
    shifted.getMonth(),
    shifted.getDate(),
  );

  if (minDate && nextIso < minDate) return null;
  if (maxDate && nextIso > maxDate) return null;
  return nextIso;
}
