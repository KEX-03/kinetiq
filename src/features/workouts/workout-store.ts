import { db, newId } from '@/db/client';
import { toExercise, type Exercise, type ExerciseRow } from '@/features/exercises/exercise-store';
import {
  EARLIER_THAN,
  earlierThanParams,
  loadHistoryBefore,
  type WorkoutPosition,
} from '@/features/progress/progress-store';
import { findPrs, type ExerciseHistory, type PrKind } from '@/features/progress/records';
import { minutesBetween } from '@/utils/time';

export const MAX_WEIGHT_KG = 1000;
export const MAX_REPS = 999;
/** Longest duration accepted for a workout entered after the fact. */
export const MAX_PAST_DURATION_MIN = 24 * 60;
/** Longest workout name and note, in characters. */
export const WORKOUT_NAME_MAX = 60;
export const WORKOUT_NOTE_MAX = 300;

export type WorkoutSet = {
  id: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  createdAt: number;
};

export type PreviousSet = { weightKg: number; reps: number };

export type WorkoutExercise = {
  /** workout_exercises row id */
  id: string;
  exercise: Exercise;
  sets: WorkoutSet[];
  /** Sets from the most recent earlier workout that included this exercise. */
  previous: PreviousSet[];
  /** Bests from earlier workouts, used to spot new PRs. */
  history: ExerciseHistory;
  /** Records each set broke, by set id. Recomputed on every load so edits stay correct. */
  prsBySetId: Record<string, PrKind[]>;
};

export type WorkoutDetail = {
  id: string;
  startedAt: number;
  finishedAt: number | null;
  /** When the workout was entered after the fact; null if it was recorded live. */
  loggedAt: number | null;
  /** Optional name ("Push day") and note; null when not set. */
  name: string | null;
  note: string | null;
  exercises: WorkoutExercise[];
};

export type ActiveWorkout = { id: string; startedAt: number };

export type WorkoutSummary = {
  id: string;
  startedAt: number;
  finishedAt: number;
  loggedAt: number | null;
  name: string | null;
  note: string | null;
  exerciseCount: number;
  setCount: number;
  volumeKg: number;
};

type SetRow = { id: string; exercise_id: string; weight_kg: number; reps: number; created_at: number };

function toSet(row: SetRow): WorkoutSet {
  return {
    id: row.id,
    exerciseId: row.exercise_id,
    weightKg: row.weight_kg,
    reps: row.reps,
    createdAt: row.created_at,
  };
}

/** The unfinished workout, if any. Only one can be active at a time. */
export async function getActiveWorkout(): Promise<ActiveWorkout | null> {
  const row = await db.getFirstAsync<{ id: string; started_at: number }>(
    `SELECT id, started_at FROM workouts
     WHERE deleted = 0 AND finished_at IS NULL
     ORDER BY started_at DESC LIMIT 1`,
  );
  return row ? { id: row.id, startedAt: row.started_at } : null;
}

/** Starts a workout, or returns the active one if a workout is already in progress. */
export async function startWorkout(): Promise<ActiveWorkout> {
  const existing = await getActiveWorkout();
  if (existing) return existing;

  const now = Date.now();
  const workout = { id: newId(), startedAt: now };
  await db.runAsync(
    'INSERT INTO workouts (id, started_at, finished_at, updated_at, deleted) VALUES (?, ?, NULL, ?, 0)',
    workout.id,
    now,
    now,
  );
  return workout;
}

/**
 * Minutes a finished workout lasted, or null when it was entered after the fact without a
 * duration (saved with finished_at = started_at).
 */
export function durationMinutes(workout: {
  startedAt: number;
  finishedAt: number;
  loggedAt: number | null;
}): number | null {
  if (workout.loggedAt !== null && workout.finishedAt <= workout.startedAt) return null;
  return minutesBetween(workout.startedAt, workout.finishedAt);
}

/**
 * Sets from the most recent finished workout before `position` that included this exercise.
 * "Most recent" is by workout date, not by when the workout was entered.
 */
export async function getPreviousSets(exerciseId: string, position: WorkoutPosition): Promise<PreviousSet[]> {
  const rows = await db.getAllAsync<{ weight_kg: number; reps: number }>(
    `SELECT weight_kg, reps FROM sets
     WHERE deleted = 0 AND exercise_id = ? AND workout_id = (
       SELECT w.id FROM workouts w
       JOIN sets s ON s.workout_id = w.id
       WHERE s.exercise_id = ? AND s.deleted = 0 AND w.deleted = 0 AND ${EARLIER_THAN}
       ORDER BY w.started_at DESC, w.id DESC
       LIMIT 1
     )
     ORDER BY created_at`,
    exerciseId,
    exerciseId,
    ...earlierThanParams(position),
  );
  return rows.map((row) => ({ weightKg: row.weight_kg, reps: row.reps }));
}

export async function loadWorkout(id: string): Promise<WorkoutDetail | null> {
  const workout = await db.getFirstAsync<{
    id: string;
    started_at: number;
    finished_at: number | null;
    logged_at: number | null;
    name: string | null;
    note: string | null;
  }>(
    'SELECT id, started_at, finished_at, logged_at, name, note FROM workouts WHERE id = ? AND deleted = 0',
    id,
  );
  if (!workout) return null;

  const exerciseRows = await db.getAllAsync<ExerciseRow & { workout_exercise_id: string }>(
    `SELECT we.id AS workout_exercise_id, e.id, e.name, e.muscle_group, e.equipment, e.is_custom, e.variation_of
     FROM workout_exercises we
     JOIN exercises e ON e.id = we.exercise_id
     WHERE we.workout_id = ? AND we.deleted = 0
     ORDER BY we.position`,
    id,
  );
  const setRows = await db.getAllAsync<SetRow>(
    `SELECT id, exercise_id, weight_kg, reps, created_at FROM sets
     WHERE workout_id = ? AND deleted = 0
     ORDER BY created_at`,
    id,
  );
  const sets = setRows.map(toSet);

  const position: WorkoutPosition = { startedAt: workout.started_at, id: workout.id };
  const exercises: WorkoutExercise[] = [];
  for (const row of exerciseRows) {
    const exerciseSets = sets.filter((set) => set.exerciseId === row.id);
    const history = await loadHistoryBefore(row.id, position);
    const prs = findPrs(history, exerciseSets);
    exercises.push({
      id: row.workout_exercise_id,
      exercise: toExercise(row),
      sets: exerciseSets,
      previous: await getPreviousSets(row.id, position),
      history,
      prsBySetId: Object.fromEntries(exerciseSets.map((set, index) => [set.id, prs[index]])),
    });
  }

  return {
    id: workout.id,
    startedAt: workout.started_at,
    finishedAt: workout.finished_at,
    loggedAt: workout.logged_at,
    name: workout.name,
    note: workout.note,
    exercises,
  };
}

/** Adds an exercise to the end of a workout. Does nothing if it's already in the workout. */
export async function addExerciseToWorkout(workoutId: string, exerciseId: string): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    const existing = await txn.getFirstAsync<{ id: string }>(
      'SELECT id FROM workout_exercises WHERE workout_id = ? AND exercise_id = ? AND deleted = 0',
      workoutId,
      exerciseId,
    );
    if (existing) return;

    const last = await txn.getFirstAsync<{ position: number | null }>(
      'SELECT MAX(position) AS position FROM workout_exercises WHERE workout_id = ?',
      workoutId,
    );
    await txn.runAsync(
      `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, updated_at, deleted)
       VALUES (?, ?, ?, ?, ?, 0)`,
      newId(),
      workoutId,
      exerciseId,
      (last?.position ?? -1) + 1,
      Date.now(),
    );
  });
}

/**
 * Puts a just-created variation into an active workout, next to the exercise it was made from:
 * - original in the workout with no sets yet: the variation takes its place;
 * - original has sets: the variation goes right below it (those sets stay on the original);
 * - original not in the workout: the variation is added at the end.
 * Does nothing for a finished workout or if the variation is already in it.
 */
export async function addVariationToWorkout(
  workoutId: string,
  originalId: string,
  variationId: string,
): Promise<void> {
  let append = false;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const workout = await txn.getFirstAsync<{ finished_at: number | null }>(
      'SELECT finished_at FROM workouts WHERE id = ? AND deleted = 0',
      workoutId,
    );
    if (!workout || workout.finished_at !== null) return;

    const alreadyIn = await txn.getFirstAsync<{ id: string }>(
      'SELECT id FROM workout_exercises WHERE workout_id = ? AND exercise_id = ? AND deleted = 0',
      workoutId,
      variationId,
    );
    if (alreadyIn) return;

    const original = await txn.getFirstAsync<{ id: string; position: number }>(
      'SELECT id, position FROM workout_exercises WHERE workout_id = ? AND exercise_id = ? AND deleted = 0',
      workoutId,
      originalId,
    );
    if (!original) {
      append = true;
      return;
    }

    const now = Date.now();
    const hasSets = await txn.getFirstAsync<{ id: string }>(
      'SELECT id FROM sets WHERE workout_id = ? AND exercise_id = ? AND deleted = 0 LIMIT 1',
      workoutId,
      originalId,
    );
    let position = original.position;
    if (hasSets) {
      position = original.position + 1;
      await txn.runAsync(
        `UPDATE workout_exercises SET position = position + 1, updated_at = ?
         WHERE workout_id = ? AND position >= ? AND deleted = 0`,
        now,
        workoutId,
        position,
      );
    } else {
      await txn.runAsync(
        'UPDATE workout_exercises SET deleted = 1, updated_at = ? WHERE id = ?',
        now,
        original.id,
      );
    }
    await txn.runAsync(
      `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, updated_at, deleted)
       VALUES (?, ?, ?, ?, ?, 0)`,
      newId(),
      workoutId,
      variationId,
      position,
      now,
    );
  });
  if (append) await addExerciseToWorkout(workoutId, variationId);
}

/** Soft-deletes an exercise from a workout, along with its sets in that workout. */
export async function removeExerciseFromWorkout(
  workoutExerciseId: string,
  workoutId: string,
  exerciseId: string,
): Promise<void> {
  const now = Date.now();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(
      'UPDATE workout_exercises SET deleted = 1, updated_at = ? WHERE id = ?',
      now,
      workoutExerciseId,
    );
    await txn.runAsync(
      'UPDATE sets SET deleted = 1, updated_at = ? WHERE workout_id = ? AND exercise_id = ? AND deleted = 0',
      now,
      workoutId,
      exerciseId,
    );
  });
}

/** Saves a set immediately. Weight is in kg. */
export async function logSet(
  workoutId: string,
  exerciseId: string,
  weightKg: number,
  reps: number,
): Promise<WorkoutSet> {
  const now = Date.now();
  const set: WorkoutSet = { id: newId(), exerciseId, weightKg, reps, createdAt: now };
  await db.runAsync(
    `INSERT INTO sets (id, workout_id, exercise_id, weight_kg, reps, created_at, updated_at, deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    set.id,
    workoutId,
    exerciseId,
    weightKg,
    reps,
    now,
    now,
  );
  return set;
}

export async function updateSet(id: string, weightKg: number, reps: number): Promise<void> {
  await db.runAsync(
    'UPDATE sets SET weight_kg = ?, reps = ?, updated_at = ? WHERE id = ?',
    weightKg,
    reps,
    Date.now(),
    id,
  );
}

export async function deleteSet(id: string): Promise<void> {
  await db.runAsync('UPDATE sets SET deleted = 1, updated_at = ? WHERE id = ?', Date.now(), id);
}

export async function finishWorkout(id: string): Promise<void> {
  const now = Date.now();
  await db.runAsync('UPDATE workouts SET finished_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}

export type WorkoutToCopy = {
  startedAt: number;
  name: string | null;
  exercises: { exercise: Exercise; sets: PreviousSet[] }[];
};

/**
 * A finished workout's exercises and set values, to start a new past workout from.
 * Read only. Exercises that were deleted, and exercises with no sets, are left out.
 */
export async function loadWorkoutToCopy(id: string): Promise<WorkoutToCopy | null> {
  const workout = await db.getFirstAsync<{ started_at: number; name: string | null }>(
    'SELECT started_at, name FROM workouts WHERE id = ? AND deleted = 0 AND finished_at IS NOT NULL',
    id,
  );
  if (!workout) return null;

  const exerciseRows = await db.getAllAsync<ExerciseRow>(
    `SELECT e.id, e.name, e.muscle_group, e.equipment, e.is_custom, e.variation_of
     FROM workout_exercises we
     JOIN exercises e ON e.id = we.exercise_id
     WHERE we.workout_id = ? AND we.deleted = 0 AND e.deleted = 0
     ORDER BY we.position`,
    id,
  );
  const setRows = await db.getAllAsync<{ exercise_id: string; weight_kg: number; reps: number }>(
    `SELECT exercise_id, weight_kg, reps FROM sets
     WHERE workout_id = ? AND deleted = 0
     ORDER BY created_at`,
    id,
  );

  const exercises = exerciseRows
    .map((row) => ({
      exercise: toExercise(row),
      sets: setRows
        .filter((set) => set.exercise_id === row.id)
        .map((set) => ({ weightKg: set.weight_kg, reps: set.reps })),
    }))
    .filter((item) => item.sets.length > 0);
  return { startedAt: workout.started_at, name: workout.name, exercises };
}

export type PastWorkoutInput = {
  /** When the workout started (ms). It must not be in the future. */
  startedAt: number;
  /** Whole minutes, or null if the user didn't record how long it took. */
  durationMin: number | null;
  /** Optional name and note, as typed; blank means not set. */
  name?: string;
  note?: string;
  /** In workout order. Exercises without sets are skipped. */
  exercises: { exerciseId: string; sets: PreviousSet[] }[];
};

function assertValidPastWorkout(input: PastWorkoutInput, now: number): void {
  const finishedAt = input.startedAt + (input.durationMin ?? 0) * 60_000;
  if (!Number.isInteger(input.startedAt) || input.startedAt < 0 || finishedAt > now) {
    throw new Error('A past workout must have started and finished before now');
  }
  if (
    input.durationMin !== null &&
    (!Number.isInteger(input.durationMin) || input.durationMin < 1 || input.durationMin > MAX_PAST_DURATION_MIN)
  ) {
    throw new Error('Invalid duration');
  }
  const ids = input.exercises.map((item) => item.exerciseId);
  if (new Set(ids).size !== ids.length) throw new Error('An exercise appears twice');
  const sets = input.exercises.flatMap((item) => item.sets);
  if (sets.length === 0) throw new Error('A past workout needs at least one set');
  for (const set of sets) {
    if (!(set.weightKg >= 0 && set.weightKg <= MAX_WEIGHT_KG)) throw new Error('Invalid weight');
    if (!Number.isInteger(set.reps) || set.reps < 1 || set.reps > MAX_REPS) throw new Error('Invalid reps');
  }
}

/**
 * Saves a workout that already happened, in one transaction: the workout (finished, with
 * logged_at = now), its exercises and its sets. It only inserts new rows; nothing that already
 * exists changes. Records and "last time" come from workout dates, so they include it on their own.
 * Returns the new workout's id.
 */
export async function savePastWorkout(input: PastWorkoutInput): Promise<string> {
  const now = Date.now();
  assertValidPastWorkout(input, now);

  const workoutId = newId();
  const finishedAt = input.startedAt + (input.durationMin ?? 0) * 60_000;
  const exercises = input.exercises.filter((item) => item.sets.length > 0);

  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(
      `INSERT INTO workouts (id, started_at, finished_at, logged_at, name, note, updated_at, deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      workoutId,
      input.startedAt,
      finishedAt,
      now,
      cleanText(input.name, WORKOUT_NAME_MAX),
      cleanText(input.note, WORKOUT_NOTE_MAX),
      now,
    );

    // created_at keeps the sets in entry order and places them at the workout's own date.
    let setIndex = 0;
    for (const [position, item] of exercises.entries()) {
      await txn.runAsync(
        `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, 0)`,
        newId(),
        workoutId,
        item.exerciseId,
        position,
        now,
      );
      for (const set of item.sets) {
        await txn.runAsync(
          `INSERT INTO sets (id, workout_id, exercise_id, weight_kg, reps, created_at, updated_at, deleted)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
          newId(),
          workoutId,
          item.exerciseId,
          set.weightKg,
          set.reps,
          input.startedAt + setIndex,
          now,
        );
        setIndex++;
      }
    }
  });
  return workoutId;
}

/** How far around its start a workout without a duration counts as "at the same time". */
const NO_DURATION_WINDOW_MS = 30 * 60_000;

function timeWindow(startedAt: number, finishedAt: number): [number, number] {
  return finishedAt > startedAt
    ? [startedAt, finishedAt]
    : [startedAt - NO_DURATION_WINDOW_MS, startedAt + NO_DURATION_WINDOW_MS];
}

/**
 * Another workout (finished or in progress) that overlaps the given time, to warn about
 * entering the same workout twice. Without a duration, ±30 minutes around the start counts.
 */
export async function findOverlappingWorkout(
  startedAt: number,
  durationMin: number | null,
  excludeId?: string,
): Promise<{ id: string; startedAt: number } | null> {
  const [start, end] = timeWindow(startedAt, startedAt + (durationMin ?? 0) * 60_000);
  const longest = MAX_PAST_DURATION_MIN * 60_000 + NO_DURATION_WINDOW_MS;
  const rows = await db.getAllAsync<{ id: string; started_at: number; finished_at: number | null }>(
    `SELECT id, started_at, finished_at FROM workouts
     WHERE deleted = 0 AND id != ? AND started_at > ? AND started_at < ?
     ORDER BY started_at`,
    excludeId ?? '',
    start - longest,
    end + NO_DURATION_WINDOW_MS,
  );
  const now = Date.now();
  const match = rows.find((row) => {
    const [otherStart, otherEnd] =
      row.finished_at === null ? [row.started_at, Math.max(now, row.started_at + 1)] : timeWindow(row.started_at, row.finished_at);
    return otherStart < end && start < otherEnd;
  });
  return match ? { id: match.id, startedAt: match.started_at } : null;
}

export type WorkoutTimes = { id: string; startedAt: number; finishedAt: number; loggedAt: number | null };

/** Date and time of a finished workout, for changing them. Null if it's missing or still running. */
export async function getWorkoutTimes(id: string): Promise<WorkoutTimes | null> {
  const row = await db.getFirstAsync<{ id: string; started_at: number; finished_at: number; logged_at: number | null }>(
    `SELECT id, started_at, finished_at, logged_at FROM workouts
     WHERE id = ? AND deleted = 0 AND finished_at IS NOT NULL`,
    id,
  );
  return row
    ? { id: row.id, startedAt: row.started_at, finishedAt: row.finished_at, loggedAt: row.logged_at }
    : null;
}

/**
 * Moves a finished workout to another date and time, or changes its duration. Only the workout
 * row changes; its sets stay as they are. History, "last time" and records follow on their own
 * because they're ordered by workout date. A workout recorded live always keeps a duration.
 */
export async function updateWorkoutTimes(id: string, startedAt: number, durationMin: number | null): Promise<void> {
  const now = Date.now();
  const finishedAt = startedAt + (durationMin ?? 0) * 60_000;
  if (!Number.isInteger(startedAt) || startedAt < 0 || finishedAt > now) {
    throw new Error('A workout must have started and finished before now');
  }
  if (
    durationMin !== null &&
    (!Number.isInteger(durationMin) || durationMin < 1 || durationMin > MAX_PAST_DURATION_MIN)
  ) {
    throw new Error('Invalid duration');
  }
  await db.withExclusiveTransactionAsync(async (txn) => {
    const workout = await txn.getFirstAsync<{ logged_at: number | null }>(
      'SELECT logged_at FROM workouts WHERE id = ? AND deleted = 0 AND finished_at IS NOT NULL',
      id,
    );
    if (!workout) throw new Error('Workout not found');
    if (workout.logged_at === null && durationMin === null) {
      throw new Error('A workout recorded live needs a duration');
    }
    await txn.runAsync(
      'UPDATE workouts SET started_at = ?, finished_at = ?, updated_at = ? WHERE id = ?',
      startedAt,
      finishedAt,
      now,
      id,
    );
  });
}

/** Soft-deletes a workout and everything logged in it. */
export async function deleteWorkout(id: string): Promise<void> {
  const now = Date.now();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('UPDATE workouts SET deleted = 1, updated_at = ? WHERE id = ?', now, id);
    await txn.runAsync(
      'UPDATE workout_exercises SET deleted = 1, updated_at = ? WHERE workout_id = ? AND deleted = 0',
      now,
      id,
    );
    await txn.runAsync(
      'UPDATE sets SET deleted = 1, updated_at = ? WHERE workout_id = ? AND deleted = 0',
      now,
      id,
    );
  });
}

/** Finished workouts, newest first, with totals. */
export async function listFinishedWorkouts(): Promise<WorkoutSummary[]> {
  const rows = await db.getAllAsync<{
    id: string;
    started_at: number;
    finished_at: number;
    logged_at: number | null;
    name: string | null;
    note: string | null;
    exercise_count: number;
    set_count: number;
    volume_kg: number;
  }>(
    `SELECT w.id, w.started_at, w.finished_at, w.logged_at, w.name, w.note,
       COUNT(DISTINCT s.exercise_id) AS exercise_count,
       COUNT(s.id) AS set_count,
       COALESCE(SUM(s.weight_kg * s.reps), 0) AS volume_kg
     FROM workouts w
     LEFT JOIN sets s ON s.workout_id = w.id AND s.deleted = 0
     WHERE w.deleted = 0 AND w.finished_at IS NOT NULL
     GROUP BY w.id
     ORDER BY w.started_at DESC, w.id DESC`,
  );
  return rows.map((row) => ({
    id: row.id,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    loggedAt: row.logged_at,
    name: row.name,
    note: row.note,
    exerciseCount: row.exercise_count,
    setCount: row.set_count,
    volumeKg: row.volume_kg,
  }));
}

/** Trimmed text, cut to `max` characters; null when blank. */
function cleanText(text: string | null | undefined, max: number): string | null {
  const trimmed = (text ?? '').trim().slice(0, max).trim();
  return trimmed === '' ? null : trimmed;
}

/** Sets a workout's name and note (live or finished). Blank text clears them. */
export async function updateWorkoutDetails(id: string, name: string, note: string): Promise<void> {
  await db.runAsync(
    'UPDATE workouts SET name = ?, note = ?, updated_at = ? WHERE id = ? AND deleted = 0',
    cleanText(name, WORKOUT_NAME_MAX),
    cleanText(note, WORKOUT_NOTE_MAX),
    Date.now(),
    id,
  );
}

/** Names used before, most recently used first, each once. For suggestions while naming a workout. */
export async function loadRecentWorkoutNames(limit = 6): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM workouts
     WHERE deleted = 0 AND name IS NOT NULL
     GROUP BY name
     ORDER BY MAX(started_at) DESC
     LIMIT ?`,
    limit,
  );
  return rows.map((row) => row.name);
}

export type FinishInfo = { name: string | null; note: string | null; setCount: number; finished: boolean };

/** What the finish prompt needs: the workout's name, note and logged sets. Null if it's gone. */
export async function loadFinishInfo(id: string): Promise<FinishInfo | null> {
  const row = await db.getFirstAsync<{
    name: string | null;
    note: string | null;
    finished_at: number | null;
    set_count: number;
  }>(
    `SELECT w.name, w.note, w.finished_at,
       (SELECT COUNT(*) FROM sets s WHERE s.workout_id = w.id AND s.deleted = 0) AS set_count
     FROM workouts w WHERE w.id = ? AND w.deleted = 0`,
    id,
  );
  if (!row) return null;
  return { name: row.name, note: row.note, setCount: row.set_count, finished: row.finished_at !== null };
}
