import { getCalendars } from 'expo-localization';

import { localDateKey } from '@/utils/time';

/** A calendar month in local time; `month` is 0–11 like Date. */
export type Month = { year: number; month: number };

/** How a day looks on the History calendar. Today is marked separately. */
export type DayStatus = 'workout' | 'none';

export function monthOf(date: Date): Month {
  return { year: date.getFullYear(), month: date.getMonth() };
}

/** Built with new Date(y, m, 1) so clock changes can't push it into the wrong month. */
export function addMonths(value: Month, count: number): Month {
  return monthOf(new Date(value.year, value.month + count, 1));
}

export function isSameMonth(a: Month, b: Month): boolean {
  return a.year === b.year && a.month === b.month;
}

/** Local start of the month and local start of the next month, in ms. */
export function monthRange(value: Month): { start: number; end: number } {
  return {
    start: new Date(value.year, value.month, 1).getTime(),
    end: new Date(value.year, value.month + 1, 1).getTime(),
  };
}

/** First day of the week from the device's region, as a Date.getDay() index (0 = Sunday). Monday if unknown. */
export function weekStart(): number {
  const first = getCalendars()[0]?.firstWeekday; // 1 = Sunday … 7 = Saturday
  return first ? (first - 1) % 7 : 1;
}

/**
 * The month as weeks of day keys (YYYY-MM-DD), starting on `firstDay`.
 * Days outside the month are null so every week has 7 cells.
 */
export function monthGrid(value: Month, firstDay: number): (string | null)[][] {
  const lead = (new Date(value.year, value.month, 1).getDay() - firstDay + 7) % 7;
  const daysInMonth = new Date(value.year, value.month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(localDateKey(new Date(value.year, value.month, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Short weekday names in the device's language, starting on `firstDay`. */
export function weekdayLabels(firstDay: number): string[] {
  // 4 January 2026 is a Sunday.
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 4 + ((firstDay + i) % 7)).toLocaleDateString(undefined, { weekday: 'narrow' }),
  );
}

/** Month name and year in the device's language, e.g. "December 2026". */
export function formatMonth(value: Month): string {
  return new Date(value.year, value.month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function dayStatus(key: string, workoutDays: Map<string, number>): DayStatus {
  return workoutDays.has(key) ? 'workout' : 'none';
}
