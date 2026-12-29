import { describe, expect, it } from 'vitest';
import {
  CalendarError,
  addBusinessDays,
  countBusinessDays,
  dayInfo,
  holidaysOf,
  parseDate,
} from '../src/lib/businessDays.js';
import { convert } from '../src/lib/convert.js';

const d = (s: string) => parseDate(s);

describe('dayInfo', () => {
  it('treats a Saturday make-up workday as a business day (2025-02-08)', () => {
    expect(dayInfo(d('2025-02-08'))).toMatchObject({ isBusinessDay: true, type: 'makeup_workday' });
  });

  it('marks Lunar New Year 2027 as holiday', () => {
    expect(dayInfo(d('2027-02-05'))).toMatchObject({ isBusinessDay: false, name: '農曆除夕' });
  });

  it('falls back to weekday/weekend rules', () => {
    expect(dayInfo(d('2026-12-28'))).toMatchObject({ isBusinessDay: true, type: 'weekday', weekday: '一' });
    expect(dayInfo(d('2026-12-27'))).toMatchObject({ isBusinessDay: false, type: 'weekend', weekday: '日' });
  });

  it('rejects uncovered years and invalid dates', () => {
    expect(() => dayInfo(d('2035-01-01'))).toThrow(CalendarError);
    expect(() => parseDate('2027-02-30')).toThrow(CalendarError);
    expect(() => parseDate('hello')).toThrow(CalendarError);
    expect(parseDate('20270101').toISOString().slice(0, 10)).toBe('2027-01-01');
  });
});

describe('countBusinessDays', () => {
  it('counts Feb 2027 excluding Lunar New Year (20 weekdays − 5 holidays)', () => {
    const r = countBusinessDays(d('2027-02-01'), d('2027-02-28'));
    expect(r.businessDays).toBe(15);
    expect(r.calendarDays).toBe(28);
  });

  it('returns a negative count when from > to', () => {
    expect(countBusinessDays(d('2027-02-28'), d('2027-02-01')).businessDays).toBe(-15);
  });

  it('limits range size', () => {
    expect(() => countBusinessDays(d('2017-01-01'), d('2027-12-31'))).toThrow(/range/);
  });
});

describe('addBusinessDays', () => {
  it('skips the 2027 Lunar New Year block', () => {
    expect(addBusinessDays(d('2027-02-03'), 1)).toBe('2027-02-11');
    expect(addBusinessDays(d('2027-02-11'), -1)).toBe('2027-02-03');
  });

  it('n = 0 rolls forward to the next business day', () => {
    expect(addBusinessDays(d('2027-02-06'), 0)).toBe('2027-02-11');
    expect(addBusinessDays(d('2027-02-03'), 0)).toBe('2027-02-03');
  });

  it('validates n', () => {
    expect(() => addBusinessDays(d('2027-01-01'), 1.5)).toThrow(CalendarError);
  });
});

describe('holidaysOf', () => {
  it('filters by type and weekend', () => {
    const all = holidaysOf(2027);
    const weekdayOnly = holidaysOf(2027, { includeWeekendHolidays: false });
    expect(all.count).toBeGreaterThan(weekdayOnly.count);
    expect(holidaysOf(2025, { type: 'makeup_workday' }).entries.map((e) => e.date)).toEqual(['2025-02-08']);
  });
});

describe('convert', () => {
  it('converts to Taiwan phrasing by default', () => {
    expect(convert('软件开发需要鼠标和内存')).toBe('軟體開發需要滑鼠和記憶體');
  });
  it('supports character-only conversion', () => {
    expect(convert('软件', 'tw')).toBe('軟件');
  });
});
