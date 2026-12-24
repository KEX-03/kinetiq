import { db } from '@/db/client';

import { savePastWorkout } from './workout-store';

/**
 * Development only: sample past workouts for testing ordering, "last time" and PRs before the
 * past-workout screen exists. Uses built-in exercise ids from src/db/seed.ts.
 */
const BENCH_PRESS = '10c5d700-493f-4bb7-996b-f750fcdb4184';
const BACK_SQUAT = '4375a95f-eb17-4d8e-90d0-f68ccdf340f8';
const DAY_MS = 24 * 60 * 60 * 1000;

function assertDev(): void {
  if (!__DEV__) throw new Error('Sample workouts are only available in development');
}

/** A heavy bench session (200 kg × 5, 5, 5, no duration) one day before the oldest workout. */
export async function addSampleBeforeOldest(): Promise<number> {
  assertDev();
  const oldest = await db.getFirstAsync<{ started_at: number | null }>(
    'SELECT MIN(started_at) AS started_at FROM workouts WHERE deleted = 0 AND finished_at IS NOT NULL',
  );
  const fallback = new Date();
  fallback.setDate(fallback.getDate() - 7);
  fallback.setHours(7, 0, 0, 0);
  const startedAt = oldest?.started_at != null ? oldest.started_at - DAY_MS : fallback.getTime();

  await savePastWorkout({
    startedAt,
    durationMin: null,
    exercises: [
      {
        exerciseId: BENCH_PRESS,
        sets: [
          { weightKg: 200, reps: 5 },
          { weightKg: 200, reps: 5 },
          { weightKg: 200, reps: 5 },
        ],
      },
    ],
  });
  return startedAt;
}

/** Yesterday at 07:00, 45 minutes: bench 60 kg × 8 ×3 and back squat 80 kg × 5 ×3. */
export async function addSampleYesterday(): Promise<number> {
  assertDev();
  const start = new Date();
  start.setDate(start.getDate() - 1);
  start.setHours(7, 0, 0, 0);

  await savePastWorkout({
    startedAt: start.getTime(),
    durationMin: 45,
    exercises: [
      {
        exerciseId: BENCH_PRESS,
        sets: [
          { weightKg: 60, reps: 8 },
          { weightKg: 60, reps: 8 },
          { weightKg: 60, reps: 8 },
        ],
      },
      {
        exerciseId: BACK_SQUAT,
        sets: [
          { weightKg: 80, reps: 5 },
          { weightKg: 80, reps: 5 },
          { weightKg: 80, reps: 5 },
        ],
      },
    ],
  });
  return start.getTime();
}
