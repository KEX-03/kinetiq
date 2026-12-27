import type { TFunction } from 'i18next';

import { findOverlappingWorkout, MAX_PAST_DURATION_MIN } from '@/features/workouts/workout-store';
import { confirmAsync } from '@/utils/confirm';
import { formatClockTime, formatDate } from '@/utils/time';

import type { WhenError } from './validate-draft';

export function describeWhenError(t: TFunction, error: WhenError): string {
  switch (error.kind) {
    case 'clockChange':
      return t('pastWorkout.errors.clockChange');
    case 'future':
      return t('pastWorkout.errors.future');
    case 'endsInFuture':
      return t('pastWorkout.errors.endsInFuture');
    case 'duration':
      return t('pastWorkout.errors.duration', { max: MAX_PAST_DURATION_MIN });
    case 'durationRequired':
      return t('pastWorkout.errors.durationRequired', { max: MAX_PAST_DURATION_MIN });
  }
}

/**
 * If another workout is at about the same time, asks whether to save anyway, so the same
 * workout isn't entered twice by accident. Resolves true when it's fine to save.
 */
export async function confirmNoOverlap(
  t: TFunction,
  startedAt: number,
  durationMin: number | null,
  excludeId?: string,
): Promise<boolean> {
  const other = await findOverlappingWorkout(startedAt, durationMin, excludeId);
  if (!other) return true;
  return confirmAsync(
    t('pastWorkout.overlapTitle'),
    t('pastWorkout.overlapMessage', { date: formatDate(other.startedAt), time: formatClockTime(other.startedAt) }),
    { confirm: t('pastWorkout.saveAnyway'), cancel: t('common.cancel') },
  );
}
