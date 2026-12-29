export interface DayEntry {
  date: string; // YYYY-MM-DD
  weekday: string; // 一 ~ 日
  isHoliday: boolean;
  name: string | null;
  type: 'holiday' | 'makeup_workday' | 'observance';
}

export interface YearCalendar {
  source: string;
  entries: DayEntry[];
}
