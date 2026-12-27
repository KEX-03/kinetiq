import { db } from '@/db/client';
import { toExercise, type Exercise, type ExerciseRow } from '@/features/exercises/exercise-store';
import { findPrs, type ExerciseHistory, type PrKind } from '@/features/progress/records';

/** A record set in a recent workout. */
export type RecentRecord = {
  exercise: Exercise;
  /** The most notable record that workout broke for this exercise. */
  kind: PrKind;
  /** The set that broke it (for volume: the set that pushed the total past the old best). */
  weightKg: number;
  reps: number;
  /** That workout's total weight × reps for the exercise. */
  volumeKg: number;
  startedAt: number;
  workoutId: string;
};

/** How far back "recent" goes, and how many recently trained exercises are checked. */
const RECENT_DAYS = 90;
const MAX_EXERCISES = 20;
/** When one workout broke several records for an exercise, the first of these is shown. */
const KIND_ORDER: readonly PrKind[] = ['weight', 'e1rm', 'reps', 'volume'];

type SetRow = { workout_id: string; started_at: number; weight_kg: number; reps: number };

/**
 * The latest record for each recently trained exercise, newest first, at most one per exercise.
 * Records are never stored: each exercise's sets are replayed in workout order (start time, then
 * id) with the same rules as the PR marks, so a backdated workout moves records correctly.
 */
export async function loadRecentRecords(limit: number): Promise<RecentRecord[]> {
  const since = Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000;
  const exercises = await db.getAllAsync<ExerciseRow & { last_started_at: number }>(
    `SELECT e.id, e.name, e.muscle_group, e.equipment, e.is_custom, e.variation_of,
       MAX(w.started_at) AS last_started_at
     FROM sets s
     JOIN workouts w ON w.id = s.workout_id
     JOIN exercises e ON e.id = s.exercise_id
     WHERE s.deleted = 0 AND w.deleted = 0 AND e.deleted = 0
       AND w.finished_at IS NOT NULL AND w.started_at >= ?
     GROUP BY e.id
     ORDER BY last_started_at DESC
     LIMIT ?`,
    since,
    MAX_EXERCISES,
  );

  const records: RecentRecord[] = [];
  for (const row of exercises) {
    const latest = await latestRecord(row.id, since);
    if (latest) records.push({ exercise: toExercise(row), ...latest });
  }
  return records.sort((a, b) => b.startedAt - a.startedAt).slice(0, limit);
}

async function latestRecord(
  exerciseId: string,
  since: number,
): Promise<Omit<RecentRecord, 'exercise'> | null> {
  const rows = await db.getAllAsync<SetRow>(
    `SELECT s.workout_id, w.started_at, s.weight_kg, s.reps
     FROM sets s
     JOIN workouts w ON w.id = s.workout_id
     WHERE s.exercise_id = ? AND s.deleted = 0 AND w.deleted = 0 AND w.finished_at IS NOT NULL
     ORDER BY w.started_at, w.id, s.created_at`,
    exerciseId,
  );

  // Most reps at each weight (rounded like loadHistoryBefore) and best workout volume so far.
  const repMaxByWeight = new Map<number, number>();
  let bestSessionVolumeKg = 0;
  let latest: Omit<RecentRecord, 'exercise'> | null = null;

  let i = 0;
  while (i < rows.length) {
    const { workout_id: workoutId, started_at: startedAt } = rows[i];
    const sets: { weightKg: number; reps: number }[] = [];
    while (i < rows.length && rows[i].workout_id === workoutId) {
      sets.push({ weightKg: rows[i].weight_kg, reps: rows[i].reps });
      i++;
    }

    const history: ExerciseHistory = {
      repMaxByWeight: [...repMaxByWeight].map(([weightKg, reps]) => ({ weightKg, reps })),
      bestSessionVolumeKg,
    };
    const prs = findPrs(history, sets);
    const volumeKg = sets.reduce((total, set) => total + set.weightKg * set.reps, 0);

    if (startedAt >= since) {
      for (const kind of KIND_ORDER) {
        const index = prs.findIndex((kinds) => kinds.includes(kind));
        if (index >= 0) {
          latest = {
            kind,
            weightKg: sets[index].weightKg,
            reps: sets[index].reps,
            volumeKg,
            startedAt,
            workoutId,
          };
          break;
        }
      }
    }

    for (const set of sets) {
      const weight = Math.round(set.weightKg * 100) / 100;
      repMaxByWeight.set(weight, Math.max(repMaxByWeight.get(weight) ?? 0, set.reps));
    }
    bestSessionVolumeKg = Math.max(bestSessionVolumeKg, volumeKg);
  }
  return latest;
}

/** Names of the exercises in a workout that have sets, in workout order. */
export async function loadWorkoutExerciseNames(workoutId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT e.name FROM workout_exercises we
     JOIN exercises e ON e.id = we.exercise_id
     WHERE we.workout_id = ? AND we.deleted = 0
       AND EXISTS (
         SELECT 1 FROM sets s
         WHERE s.workout_id = we.workout_id AND s.exercise_id = we.exercise_id AND s.deleted = 0
       )
     ORDER BY we.position`,
    workoutId,
  );
  return rows.map((row) => row.name);
}
