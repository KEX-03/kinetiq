import { db } from '@/db/client';
import { localDateKey } from '@/utils/time';

/**
 * Number of finished workouts per local day (YYYY-MM-DD). A workout belongs to the day it
 * started on, in the phone's current time zone.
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
