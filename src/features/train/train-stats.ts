import { durationMinutes, type WorkoutSummary } from '@/features/workouts/workout-store';

export type PeriodTotals = {
  workouts: number;
  sets: number;
  volumeKg: number;
  /** Minutes trained; workouts entered without a duration don't add to it. */
  minutes: number;
};

/** Totals of the finished workouts that started in [start, end). */
export function totalsBetween(workouts: WorkoutSummary[], start: number, end: number): PeriodTotals {
  const totals: PeriodTotals = { workouts: 0, sets: 0, volumeKg: 0, minutes: 0 };
  for (const workout of workouts) {
    if (workout.startedAt < start || workout.startedAt >= end) continue;
    totals.workouts++;
    totals.sets += workout.setCount;
    totals.volumeKg += workout.volumeKg;
    totals.minutes += durationMinutes(workout) ?? 0;
  }
  return totals;
}
