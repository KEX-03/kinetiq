import { getCalendars } from 'expo-localization';

import { formatWith, localDateKey, parseDateKey } from '@/utils/time';

/** A calendar month in local time; `month` is 0–11 like Date. */
export type Month = { year: number; month: number };

/**
 * How a day looks on the History calendar. Today is marked separately and is never "missed":
 * there's still time to train.
 */
export type DayStatus = 'workout' | 'rest' | 'missed' | 'none';

export type CalendarData = {
  /** Finished workouts per day, oldest day first. */
  workoutDays: Map<string, number>;
  restDays: Set<string>;
  /** Today's key (YYYY-MM-DD). */
  today: string;
};

export function monthOf(date: Date): Month {
  return { year: date.getFullYear(), month: date.getMonth() };
}

/** Built with new Date(y, m, 1) so clock changes can't push it into the wrong month. */
export function addMonths(value: Month, count: number): Month {
  return monthOf(new Date(value.year, value.month + count, 1));
}

/** Whole months from a to b (negative if b is before a). */
export function monthsBetween(a: Month, b: Month): number {
  return (b.year - a.year) * 12 + (b.month - a.month);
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
    formatWith(new Date(2026, 0, 4 + ((firstDay + i) % 7)).getTime(), { weekday: 'narrow' }),
  );
}

/** Month name and year in the device's language, e.g. "December 2026". */
export function formatMonth(value: Month): string {
  return formatWith(new Date(value.year, value.month, 1).getTime(), { month: 'long', year: 'numeric' });
}

/** The day of the first workout ever, or null without any. Days before it are never "missed". */
export function firstWorkoutDay(workoutDays: Map<string, number>): string | null {
  return workoutDays.keys().next().value ?? null;
}

/**
 * workout: trained that day (wins over a rest mark). rest: marked as a rest day.
 * missed: an empty day after the first workout and before today. none: everything else,
 * including today while it's still empty and every future day.
 * Day keys are YYYY-MM-DD, so comparing them as strings compares the dates.
 */
export function dayStatus(key: string, data: CalendarData, firstDay: string | null): DayStatus {
  if (data.workoutDays.has(key)) return 'workout';
  if (key > data.today) return 'none';
  if (data.restDays.has(key)) return 'rest';
  if (key < data.today && firstDay !== null && key > firstDay) return 'missed';
  return 'none';
}

export type MonthSummary = { workouts: number; restDays: number; missedDays: number };

/** Totals for one month: finished workouts, rest days and missed days (see dayStatus). */
export function summarizeMonth(value: Month, data: CalendarData, firstDay: string | null): MonthSummary {
  const summary: MonthSummary = { workouts: 0, restDays: 0, missedDays: 0 };
  const daysInMonth = new Date(value.year, value.month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const key = localDateKey(new Date(value.year, value.month, day));
    const status = dayStatus(key, data, firstDay);
    if (status === 'workout') summary.workouts += data.workoutDays.get(key) ?? 0;
    else if (status === 'rest') summary.restDays++;
    else if (status === 'missed') summary.missedDays++;
  }
  return summary;
}

/**
 * Days in a row with a workout or a rest mark, counting back from today. An empty today doesn't
 * break the streak (there's still time to train): counting then starts at yesterday.
 */
export function currentStreak(data: CalendarData): number {
  const kept = (key: string) => data.workoutDays.has(key) || data.restDays.has(key);
  // setDate() moves by local calendar days, so a clock change can't skip or repeat a day.
  const day = new Date(parseDateKey(data.today));
  if (!kept(data.today)) day.setDate(day.getDate() - 1);
  let count = 0;
  while (kept(localDateKey(day))) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  return count;
}

/** The 7 day keys of the week containing `today`, starting on `firstDay` (a Date.getDay() index). */
export function weekDays(today: string, firstDay: number): string[] {
  const start = new Date(parseDateKey(today));
  start.setDate(start.getDate() - ((start.getDay() - firstDay + 7) % 7));
  return Array.from({ length: 7 }, (_, i) =>
    localDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)),
  );
}
