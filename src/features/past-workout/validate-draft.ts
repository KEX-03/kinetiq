import { parseSetInput } from '@/features/workouts/set-input';
import { MAX_PAST_DURATION_MIN, type PastWorkoutInput } from '@/features/workouts/workout-store';
import { parseDecimal } from '@/utils/units';

import { draftStartedAt, isRealLocalTime, type Draft, type DraftSet, type When } from './draft-store';

export type WhenError =
  | { kind: 'clockChange' }
  | { kind: 'future' }
  | { kind: 'duration' }
  | { kind: 'durationRequired' }
  | { kind: 'endsInFuture' };

export type DraftError =
  | WhenError
  | { kind: 'noSets' }
  | { kind: 'set'; exerciseName: string; setNumber: number; field: 'weight' | 'reps' };

/** A row left completely empty is ignored rather than treated as a mistake. */
export function isBlankSet(set: DraftSet): boolean {
  return set.weightText.trim() === '' && set.repsText.trim() === '';
}

/**
 * Checks a date, start time and duration against the current time. Run at save time, so a form
 * opened before midnight is checked against the real "now". `durationRequired` is for workouts
 * recorded live, whose length is known.
 */
export function validateWhen(
  when: When,
  now: number = Date.now(),
  durationRequired = false,
): { ok: true; startedAt: number; durationMin: number | null } | { ok: false; error: WhenError } {
  if (!isRealLocalTime(when)) return { ok: false, error: { kind: 'clockChange' } };
  const startedAt = draftStartedAt(when);
  if (startedAt > now) return { ok: false, error: { kind: 'future' } };

  if (when.durationText.trim() === '') {
    if (durationRequired) return { ok: false, error: { kind: 'durationRequired' } };
    return { ok: true, startedAt, durationMin: null };
  }
  const value = parseDecimal(when.durationText);
  if (value === null || !Number.isInteger(value) || value < 1 || value > MAX_PAST_DURATION_MIN) {
    return { ok: false, error: { kind: 'duration' } };
  }
  if (startedAt + value * 60_000 > now) return { ok: false, error: { kind: 'endsInFuture' } };
  return { ok: true, startedAt, durationMin: value };
}

/**
 * Checks a draft and turns it into what savePastWorkout takes. `skipped` names the exercises
 * that have no sets; they aren't saved, and the user is told before saving.
 */
export function validateDraft(
  draft: Draft,
  now: number = Date.now(),
): { ok: true; input: PastWorkoutInput; skipped: string[] } | { ok: false; error: DraftError } {
  const when = validateWhen(draft, now);
  if (!when.ok) return when;

  const exercises: PastWorkoutInput['exercises'] = [];
  const skipped: string[] = [];
  for (const item of draft.exercises) {
    const isBodyweight = item.exercise.equipment === 'bodyweight';
    const sets: PastWorkoutInput['exercises'][number]['sets'] = [];
    for (const [index, set] of item.sets.entries()) {
      if (isBlankSet(set)) continue;
      const result = parseSetInput(set.weightText, set.repsText, draft.unit, isBodyweight);
      if (!result.ok) {
        return {
          ok: false,
          error: { kind: 'set', exerciseName: item.exercise.name, setNumber: index + 1, field: result.error },
        };
      }
      sets.push({ weightKg: result.weightKg, reps: result.reps });
    }
    if (sets.length === 0) skipped.push(item.exercise.name);
    else exercises.push({ exerciseId: item.exercise.id, sets });
  }

  if (exercises.length === 0) return { ok: false, error: { kind: 'noSets' } };
  return {
    ok: true,
    input: {
      startedAt: when.startedAt,
      durationMin: when.durationMin,
      name: draft.nameText,
      note: draft.noteText,
      exercises,
    },
    skipped,
  };
}
