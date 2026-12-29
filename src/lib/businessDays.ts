import { CALENDAR } from '../data/calendar.generated.js';
import type { DayEntry } from './calendarTypes.js';

/** 建立 date → entry 索引 */
const INDEX = new Map<string, DayEntry>();
for (const year of Object.values(CALENDAR)) for (const e of year.entries) INDEX.set(e.date, e);

export const SUPPORTED_YEARS = Object.keys(CALENDAR).map(Number).sort((a, b) => a - b);
export const MIN_YEAR = SUPPORTED_YEARS[0]!;
export const MAX_YEAR = SUPPORTED_YEARS[SUPPORTED_YEARS.length - 1]!;

/** 單次查詢最多跨越的天數，避免濫用 */
export const MAX_RANGE_DAYS = 3660;

export class CalendarError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** 解析 YYYY-MM-DD（或 YYYYMMDD）為 UTC 日期 */
export function parseDate(s: string | undefined, field = 'date'): Date {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) throw new CalendarError('invalid_date', `${field} must be YYYY-MM-DD`);
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  if (d.getUTCMonth() !== +m[2]! - 1) throw new CalendarError('invalid_date', `${field} is not a real date`);
  return d;
}

export function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function assertCovered(d: Date) {
  const y = d.getUTCFullYear();
  if (!CALENDAR[y]) {
    throw new CalendarError(
      'year_not_covered',
      `year ${y} is not covered; supported years: ${MIN_YEAR}-${MAX_YEAR}`,
    );
  }
}

export interface DayInfo {
  date: string;
  weekday: string;
  isBusinessDay: boolean;
  isHoliday: boolean;
  name: string | null;
  type: DayEntry['type'] | 'weekday' | 'weekend';
}

export function dayInfo(d: Date): DayInfo {
  assertCovered(d);
  const date = fmt(d);
  const dow = d.getUTCDay();
  const e = INDEX.get(date);
  if (e) {
    return { date, weekday: e.weekday, isBusinessDay: !e.isHoliday, isHoliday: e.isHoliday, name: e.name, type: e.type };
  }
  const weekend = dow === 0 || dow === 6;
  return {
    date,
    weekday: WEEKDAYS[dow]!,
    isBusinessDay: !weekend,
    isHoliday: weekend,
    name: null,
    type: weekend ? 'weekend' : 'weekday',
  };
}

export function isBusinessDay(d: Date): boolean {
  return dayInfo(d).isBusinessDay;
}

const DAY = 86_400_000;

/**
 * 計算 [from, to] 區間（含頭尾）內的工作天數。
 * 若 from > to，回傳負值（與多數試算表 NETWORKDAYS 行為一致）。
 */
export function countBusinessDays(from: Date, to: Date) {
  const sign = from <= to ? 1 : -1;
  const [a, b] = sign === 1 ? [from, to] : [to, from];
  const span = Math.round((b.getTime() - a.getTime()) / DAY) + 1;
  if (span > MAX_RANGE_DAYS) {
    throw new CalendarError('range_too_large', `range must not exceed ${MAX_RANGE_DAYS} days`);
  }
  let business = 0;
  const holidays: DayInfo[] = [];
  for (let t = a.getTime(); t <= b.getTime(); t += DAY) {
    const info = dayInfo(new Date(t));
    if (info.isBusinessDay) business++;
    else if (info.type === 'holiday') holidays.push(info);
  }
  return { from: fmt(from), to: fmt(to), calendarDays: span, businessDays: sign * business, holidays };
}

/**
 * 從 date 起算第 n 個工作天（n > 0 往後，n < 0 往前，n = 0 時若當天非工作天則順延至下一個工作天）。
 * 起始日本身不計入。
 */
export function addBusinessDays(date: Date, n: number): string {
  if (!Number.isInteger(n) || Math.abs(n) > 2000) {
    throw new CalendarError('invalid_n', 'n must be an integer between -2000 and 2000');
  }
  let t = date.getTime();
  if (n === 0) {
    while (!isBusinessDay(new Date(t))) t += DAY;
    return fmt(new Date(t));
  }
  const step = n > 0 ? DAY : -DAY;
  let remaining = Math.abs(n);
  while (remaining > 0) {
    t += step;
    if (isBusinessDay(new Date(t))) remaining--;
  }
  return fmt(new Date(t));
}

export function holidaysOf(year: number, opts: { includeWeekendHolidays?: boolean; type?: string } = {}) {
  const cal = CALENDAR[year];
  if (!cal) {
    throw new CalendarError('year_not_covered', `year ${year} is not covered; supported years: ${MIN_YEAR}-${MAX_YEAR}`);
  }
  let entries = cal.entries;
  if (opts.type) entries = entries.filter((e) => e.type === opts.type);
  if (opts.includeWeekendHolidays === false) {
    entries = entries.filter((e) => !(e.isHoliday && (e.weekday === '六' || e.weekday === '日')));
  }
  return { year, source: cal.source, count: entries.length, entries };
}
