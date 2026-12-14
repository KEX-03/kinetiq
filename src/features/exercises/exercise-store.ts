import { db, newId } from '@/db/client';

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EXERCISE_NAME_MAX_LENGTH = 60;

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  isCustom: boolean;
  /** Id of the exercise this one is a variation of, or null. */
  variationOf: string | null;
};

/** Raw exercises row as returned by SQLite. */
export type ExerciseRow = {
  id: string;
  name: string;
  muscle_group: MuscleGroup;
  equipment: Equipment;
  is_custom: number;
  variation_of: string | null;
};

export function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    muscleGroup: row.muscle_group,
    equipment: row.equipment,
    isCustom: row.is_custom === 1,
    variationOf: row.variation_of,
  };
}

const SELECT_COLUMNS = 'SELECT id, name, muscle_group, equipment, is_custom, variation_of FROM exercises';

/** All exercises that aren't deleted, sorted by name. */
export async function listExercises(): Promise<Exercise[]> {
  const rows = await db.getAllAsync<ExerciseRow>(
    `${SELECT_COLUMNS} WHERE deleted = 0 ORDER BY name COLLATE NOCASE`,
  );
  return rows.map(toExercise);
}

export async function getExercise(id: string): Promise<Exercise | null> {
  const row = await db.getFirstAsync<ExerciseRow>(`${SELECT_COLUMNS} WHERE id = ?`, id);
  return row ? toExercise(row) : null;
}

export class DuplicateExerciseError extends Error {
  constructor(public readonly existing: Exercise) {
    super(`An exercise named "${existing.name}" already exists`);
  }
}

export type ExerciseDetails = { name: string; muscleGroup: MuscleGroup; equipment: Equipment };

/** Tidies the name and throws DuplicateExerciseError if another live exercise already uses it. */
async function checkedName(rawName: string, exceptId: string | null): Promise<string> {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Exercise name is required');

  const existing = await db.getFirstAsync<ExerciseRow>(
    `${SELECT_COLUMNS} WHERE deleted = 0 AND name = ? COLLATE NOCASE AND id IS NOT ?`,
    name,
    exceptId,
  );
  if (existing) throw new DuplicateExerciseError(toExercise(existing));
  return name;
}

/**
 * Saves a user-created exercise and returns it. Pass variationOf to link it to the exercise it
 * was made from. Throws DuplicateExerciseError if a non-deleted exercise already has this name.
 */
export async function createCustomExercise(
  input: ExerciseDetails,
  variationOf: string | null = null,
): Promise<Exercise> {
  const name = await checkedName(input.name, null);

  const exercise: Exercise = {
    id: newId(),
    name,
    muscleGroup: input.muscleGroup,
    equipment: input.equipment,
    isCustom: true,
    variationOf,
  };
  await db.runAsync(
    `INSERT INTO exercises (id, name, muscle_group, equipment, is_custom, variation_of, updated_at, deleted)
     VALUES (?, ?, ?, ?, 1, ?, ?, 0)`,
    exercise.id,
    exercise.name,
    exercise.muscleGroup,
    exercise.equipment,
    exercise.variationOf,
    Date.now(),
  );
  return exercise;
}

/**
 * Saves a new exercise linked to an existing one (built-in or custom). It starts with no
 * history; the original keeps its own. Throws DuplicateExerciseError like createCustomExercise.
 */
export async function createVariation(originalId: string, input: ExerciseDetails): Promise<Exercise> {
  const original = await getExercise(originalId);
  if (!original) throw new Error('Exercise not found');
  return createCustomExercise(input, original.id);
}

export type VariationLinks = {
  /** The live exercise this one was made from, or null (none, or it has been deleted). */
  original: Exercise | null;
  /** Live exercises made from this one, sorted by name. */
  variations: Exercise[];
};

export async function loadVariationLinks(exercise: Exercise): Promise<VariationLinks> {
  const originalRow = exercise.variationOf
    ? await db.getFirstAsync<ExerciseRow>(`${SELECT_COLUMNS} WHERE id = ? AND deleted = 0`, exercise.variationOf)
    : null;
  const variationRows = await db.getAllAsync<ExerciseRow>(
    `${SELECT_COLUMNS} WHERE variation_of = ? AND deleted = 0 ORDER BY name COLLATE NOCASE`,
    exercise.id,
  );
  return {
    original: originalRow ? toExercise(originalRow) : null,
    variations: variationRows.map(toExercise),
  };
}

/**
 * The part of a name to build a variation name from: drops the original's equipment when the
 * name starts with it ("Dumbbell Lateral Raise" → "Lateral Raise") or ends with it in brackets.
 */
export function variationBaseName(name: string, equipmentLabel: string): string {
  const label = equipmentLabel.toLocaleLowerCase();
  const lower = name.toLocaleLowerCase();
  if (lower.startsWith(`${label} `)) return name.slice(label.length + 1).trim();
  if (lower.endsWith(` (${label})`)) return name.slice(0, -(label.length + 3)).trim();
  return name;
}

/**
 * Changes a custom exercise's name, muscle group or equipment. Its logged sets are not touched:
 * they reference the exercise by id, so they simply show the new details.
 * Built-in exercises are read-only (their fixed ids must mean the same thing on every device).
 */
export async function updateCustomExercise(id: string, input: ExerciseDetails): Promise<void> {
  const current = await getExercise(id);
  if (!current) throw new Error('Exercise not found');
  if (!current.isCustom) throw new Error('Built-in exercises cannot be edited');

  const name = await checkedName(input.name, id);
  await db.runAsync(
    `UPDATE exercises SET name = ?, muscle_group = ?, equipment = ?, updated_at = ?
     WHERE id = ? AND is_custom = 1`,
    name,
    input.muscleGroup,
    input.equipment,
    Date.now(),
    id,
  );
}

/** Case-insensitive match where every word in the query appears somewhere in the name. */
export function matchesSearch(exercise: Exercise, query: string): boolean {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const name = exercise.name.toLocaleLowerCase();
  return words.every((word) => name.includes(word));
}
