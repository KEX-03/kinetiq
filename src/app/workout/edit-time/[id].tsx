import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import type { When } from '@/features/past-workout/draft-store';
import { validateWhen } from '@/features/past-workout/validate-draft';
import { WhenCard } from '@/features/past-workout/when-card';
import { confirmNoOverlap, describeWhenError } from '@/features/past-workout/when-checks';
import {
  durationMinutes,
  getWorkoutTimes,
  updateWorkoutTimes,
  type WorkoutTimes,
} from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { localDateKey } from '@/utils/time';

function toWhen(workout: WorkoutTimes): When {
  const start = new Date(workout.startedAt);
  const minutes = durationMinutes(workout);
  return {
    date: localDateKey(start),
    hour: start.getHours(),
    minute: start.getMinutes(),
    durationText: minutes === null ? '' : String(minutes),
  };
}

/**
 * Modal: change when a finished workout happened. Only the date, time and duration change;
 * the sets stay as they are.
 */
export default function EditWorkoutTimeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const [workout, setWorkout] = useState<WorkoutTimes | null | undefined>(undefined);
  const [value, setValue] = useState<When | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    getWorkoutTimes(id)
      .then((loaded) => {
        if (!active) return;
        setWorkout(loaded);
        if (loaded) setValue(toWhen(loaded));
      })
      .catch((e: unknown) => Alert.alert(t('workout.loadError'), String(e)));
    return () => {
      active = false;
    };
  }, [id, t]);

  if (workout === undefined) return <Screen>{null}</Screen>;
  if (workout === null || value === null) {
    return (
      <Screen>
        <Card title={t('workout.notFound')} />
      </Screen>
    );
  }

  // A workout recorded live has a known length, so it keeps one.
  const durationRequired = workout.loggedAt === null;
  const current = workout;
  const when = value;

  async function save() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    let saved = false;
    try {
      const result = validateWhen(when, Date.now(), durationRequired);
      if (!result.ok) {
        setError(describeWhenError(t, result.error));
        return;
      }
      setError(null);
      if (!(await confirmNoOverlap(t, result.startedAt, result.durationMin, current.id))) return;
      await updateWorkoutTimes(current.id, result.startedAt, result.durationMin);
      saved = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (e) {
      Alert.alert(t('workout.saveError'), String(e));
    } finally {
      busy.current = false;
      if (!saved) setSaving(false);
    }
  }

  return (
    <Screen>
      <WhenCard
        value={when}
        onChange={(patch) => setValue((previous) => (previous ? { ...previous, ...patch } : previous))}
        durationLabel={durationRequired ? t('pastWorkout.durationRequiredLabel') : undefined}
      />
      <Text style={[typography.body, { color: colors.textMuted }]}>{t('pastWorkout.editTimeHint')}</Text>
      {error ? (
        <Text accessibilityRole="alert" style={[typography.body, styles.center, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
      <Button title={t('common.save')} onPress={save} disabled={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
});
