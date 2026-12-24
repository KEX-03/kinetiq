import { parseSetInput } from '@/features/workouts/set-input';
import { MAX_PAST_DURATION_MIN, type PastWorkoutInput } from '@/features/workouts/workout-store';
import { parseDecimal } from '@/utils/units';

import { draftStartedAt, type Draft, type DraftSet } from './draft-store';

export type DraftError =
  | { kind: 'future' }
  | { kind: 'duration' }
  | { kind: 'endsInFuture' }
  | { kind: 'noSets' }
  | { kind: 'set'; exerciseName: string; setNumber: number; field: 'weight' | 'reps' };

/** A row left completely empty is ignored rather than treated as a mistake. */
export function isBlankSet(set: DraftSet): boolean {
  return set.weightText.trim() === '' && set.repsText.trim() === '';
}

/**
 * Checks a draft against the current time and turns it into what savePastWorkout takes.
 * Run at save time, so a draft started before midnight is checked against the real "now".
 */
export function validateDraft(
  draft: Draft,
  now: number = Date.now(),
): { ok: true; input: PastWorkoutInput } | { ok: false; error: DraftError } {
  const startedAt = draftStartedAt(draft);
  if (startedAt > now) return { ok: false, error: { kind: 'future' } };

  let durationMin: number | null = null;
  if (draft.durationText.trim() !== '') {
    const value = parseDecimal(draft.durationText);
    if (value === null || !Number.isInteger(value) || value < 1 || value > MAX_PAST_DURATION_MIN) {
      return { ok: false, error: { kind: 'duration' } };
    }
    if (startedAt + value * 60_000 > now) return { ok: false, error: { kind: 'endsInFuture' } };
    durationMin = value;
  }

  const exercises: PastWorkoutInput['exercises'] = [];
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
    exercises.push({ exerciseId: item.exercise.id, sets });
  }

  if (exercises.every((item) => item.sets.length === 0)) return { ok: false, error: { kind: 'noSets' } };
  return { ok: true, input: { startedAt, durationMin, exercises } };
}
