import { db, newId } from '@/db/client';
import { localDateKey } from '@/utils/time';

/**
 * Number of finished workouts per local day (YYYY-MM-DD), oldest day first. A workout belongs
 * to the day it started on, in the phone's current time zone.
 */
export async function loadWorkoutDays(): Promise<Map<string, number>> {
  const rows = await db.getAllAsync<{ started_at: number }>(
    'SELECT started_at FROM workouts WHERE deleted = 0 AND finished_at IS NOT NULL ORDER BY started_at',
  );
  const days = new Map<string, number>();
  for (const row of rows) {
    const key = localDateKey(new Date(row.started_at));
    days.set(key, (days.get(key) ?? 0) + 1);
  }
  return days;
}

/** Days marked as rest days (YYYY-MM-DD). */
export async function loadRestDays(): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ date: string }>('SELECT date FROM rest_days WHERE deleted = 0');
  return new Set(rows.map((row) => row.date));
}

/**
 * Marks a day as a rest day. One row per date: an earlier, removed mark for the same day is
 * revived instead of adding another row. Days in the future can't be marked.
 */
export async function markRestDay(date: string): Promise<void> {
  if (date > localDateKey()) throw new Error('A rest day cannot be in the future');
  const now = Date.now();
  await db.withExclusiveTransactionAsync(async (txn) => {
    const existing = await txn.getFirstAsync<{ id: string; deleted: number }>(
      'SELECT id, deleted FROM rest_days WHERE date = ? ORDER BY deleted ASC, updated_at DESC LIMIT 1',
      date,
    );
    if (existing?.deleted === 0) return;
    if (existing) {
      await txn.runAsync('UPDATE rest_days SET deleted = 0, updated_at = ? WHERE id = ?', now, existing.id);
    } else {
      await txn.runAsync(
        'INSERT INTO rest_days (id, date, updated_at, deleted) VALUES (?, ?, ?, 0)',
        newId(),
        date,
        now,
      );
    }
  });
}

/** Removes the rest-day mark from a day (soft delete). */
export async function unmarkRestDay(date: string): Promise<void> {
  await db.runAsync(
    'UPDATE rest_days SET deleted = 1, updated_at = ? WHERE date = ? AND deleted = 0',
    Date.now(),
    date,
  );
}
