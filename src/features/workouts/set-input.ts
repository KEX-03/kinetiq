import { parseDecimal, toKg, type WeightUnit } from '@/utils/units';

import { MAX_REPS, MAX_WEIGHT_KG } from './workout-store';

export type SetInputResult =
  | { ok: true; weightKg: number; reps: number }
  | { ok: false; error: 'weight' | 'reps' };

/**
 * Reads a set typed by the user: weight in their unit (empty means 0 for bodyweight exercises)
 * and whole reps. Returns kg, or which field is invalid.
 */
export function parseSetInput(
  weightText: string,
  repsText: string,
  unit: WeightUnit,
  isBodyweight: boolean,
): SetInputResult {
  const weight = isBodyweight && weightText.trim() === '' ? 0 : parseDecimal(weightText);
  if (weight === null || toKg(weight, unit) > MAX_WEIGHT_KG) return { ok: false, error: 'weight' };

  const reps = parseDecimal(repsText);
  if (reps === null || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS) {
    return { ok: false, error: 'reps' };
  }
  return { ok: true, weightKg: toKg(weight, unit), reps };
}
