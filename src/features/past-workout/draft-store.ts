import { useSyncExternalStore } from 'react';

import { newId } from '@/db/client';
import type { Exercise } from '@/features/exercises/exercise-store';
import type { PreviousSet } from '@/features/workouts/workout-store';
import { localDateKey, parseDateKey } from '@/utils/time';
import { displayWeight, parseDecimal, toKg, type WeightUnit } from '@/utils/units';

/**
 * The past workout being entered. Lives in memory only: nothing touches the database until the
 * user taps Save, so a half-entered workout can never show up in history or as the live workout.
 * Weights are kept as typed text (in `unit`) so partial input like "62." isn't lost.
 */
export type DraftSet = { key: string; weightText: string; repsText: string };
export type DraftExercise = { key: string; exercise: Exercise; sets: DraftSet[] };
export type Draft = {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** Local time of day the workout started. */
  hour: number;
  minute: number;
  /** Minutes as typed; empty means "not recorded". */
  durationText: string;
  /** Unit the weight texts are in. */
  unit: WeightUnit;
  /** Name and note as typed; blank means not set. */
  nameText: string;
  noteText: string;
  exercises: DraftExercise[];
};
/** The date and time part of a draft. Also used when changing a saved workout's date and time. */
export type When = Pick<Draft, 'date' | 'hour' | 'minute' | 'durationText'>;

let draft: Draft | null = null;
const listeners = new Set<() => void>();

function emit(next: Draft | null) {
  draft = next;
  listeners.forEach((listener) => listener());
}

function update(change: (current: Draft) => Draft) {
  if (draft) emit(change(draft));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDraft(): Draft | null {
  return useSyncExternalStore(subscribe, () => draft);
}

/**
 * Start time in ms for a local date and time. Where clocks jump forward the time doesn't exist and
 * the result lands an hour later; isRealLocalTime catches that.
 */
export function draftStartedAt(value: Pick<Draft, 'date' | 'hour' | 'minute'>): number {
  const start = new Date(parseDateKey(value.date));
  start.setHours(value.hour, value.minute, 0, 0);
  return start.getTime();
}

/** False when the date and time fall in a clock-change gap, e.g. 02:30 on the day clocks go forward. */
export function isRealLocalTime(value: Pick<Draft, 'date' | 'hour' | 'minute'>): boolean {
  const start = new Date(draftStartedAt(value));
  return start.getHours() === value.hour && start.getMinutes() === value.minute && localDateKey(start) === value.date;
}

const QUARTER_HOUR_MS = 15 * 60 * 1000;

/** Starts an empty draft dated an hour ago (rounded down to the quarter hour). */
export function startDraft(unit: WeightUnit): void {
  const start = new Date(Math.floor((Date.now() - 60 * 60 * 1000) / QUARTER_HOUR_MS) * QUARTER_HOUR_MS);
  emit({
    date: localDateKey(start),
    hour: start.getHours(),
    minute: start.getMinutes(),
    durationText: '',
    unit,
    nameText: '',
    noteText: '',
    exercises: [],
  });
}

export function clearDraft(): void {
  emit(null);
}

export function setDraftWhen(patch: Partial<When>): void {
  update((current) => ({ ...current, ...patch }));
}

export function setDraftDetails(patch: Partial<Pick<Draft, 'nameText' | 'noteText'>>): void {
  update((current) => ({ ...current, ...patch }));
}

/** Re-expresses typed weights in another unit, e.g. after the user switched kg/lb in Settings. */
export function convertDraftUnit(unit: WeightUnit): void {
  update((current) => {
    if (current.unit === unit) return current;
    const convert = (text: string) => {
      const value = parseDecimal(text);
      return value === null ? text : String(displayWeight(toKg(value, current.unit), unit));
    };
    return {
      ...current,
      unit,
      exercises: current.exercises.map((item) => ({
        ...item,
        sets: item.sets.map((set) => ({ ...set, weightText: convert(set.weightText) })),
      })),
    };
  });
}

/** Adds an exercise at the end with one empty set. Does nothing if it's already in the draft. */
export function addDraftExercise(exercise: Exercise): void {
  update((current) => {
    if (current.exercises.some((item) => item.exercise.id === exercise.id)) return current;
    const item: DraftExercise = {
      key: newId(),
      exercise,
      sets: [{ key: newId(), weightText: '', repsText: '' }],
    };
    return { ...current, exercises: [...current.exercises, item] };
  });
}

export function removeDraftExercise(exerciseKey: string): void {
  update((current) => ({
    ...current,
    exercises: current.exercises.filter((item) => item.key !== exerciseKey),
  }));
}

function updateExercise(exerciseKey: string, change: (item: DraftExercise) => DraftExercise) {
  update((current) => ({
    ...current,
    exercises: current.exercises.map((item) => (item.key === exerciseKey ? change(item) : item)),
  }));
}

/** Adds a set that copies the last one, so repeated sets are one tap each. */
export function addDraftSet(exerciseKey: string): void {
  updateExercise(exerciseKey, (item) => {
    const last = item.sets.at(-1);
    const set = { key: newId(), weightText: last?.weightText ?? '', repsText: last?.repsText ?? '' };
    return { ...item, sets: [...item.sets, set] };
  });
}

export function updateDraftSet(
  exerciseKey: string,
  setKey: string,
  patch: Partial<Pick<DraftSet, 'weightText' | 'repsText'>>,
): void {
  updateExercise(exerciseKey, (item) => ({
    ...item,
    sets: item.sets.map((set) => (set.key === setKey ? { ...set, ...patch } : set)),
  }));
}

export function removeDraftSet(exerciseKey: string, setKey: string): void {
  updateExercise(exerciseKey, (item) => ({ ...item, sets: item.sets.filter((set) => set.key !== setKey) }));
}

function setToText(exercise: Exercise, set: PreviousSet, unit: WeightUnit) {
  const isBodyweight = exercise.equipment === 'bodyweight';
  return {
    key: newId(),
    weightText: isBodyweight && set.weightKg === 0 ? '' : String(displayWeight(set.weightKg, unit)),
    repsText: String(set.reps),
  };
}

/**
 * Copies another workout's exercises and set values into the draft, to adjust from there.
 * replace: the draft's exercises are swapped out. add: they're appended, and exercises already
 * in the draft keep their own sets. Date, time and duration are left alone. The source's name fills
 * the draft's name only if that is still blank; the note belongs to that session and isn't copied.
 */
export function copyIntoDraft(
  items: { exercise: Exercise; sets: PreviousSet[] }[],
  mode: 'replace' | 'add',
  name: string | null = null,
): void {
  update((current) => {
    const kept = mode === 'replace' ? [] : current.exercises;
    const added = items
      .filter((item) => !kept.some((existing) => existing.exercise.id === item.exercise.id))
      .map((item) => ({
        key: newId(),
        exercise: item.exercise,
        sets: item.sets.map((set) => setToText(item.exercise, set, current.unit)),
      }));
    const nameText = current.nameText.trim() === '' && name ? name : current.nameText;
    return { ...current, nameText, exercises: [...kept, ...added] };
  });
}

/** Replaces an exercise's sets with the given values (weights already in the draft's unit). */
export function replaceDraftSets(exerciseKey: string, sets: { weightText: string; repsText: string }[]): void {
  updateExercise(exerciseKey, (item) => ({
    ...item,
    sets: sets.map((set) => ({ key: newId(), ...set })),
  }));
}
