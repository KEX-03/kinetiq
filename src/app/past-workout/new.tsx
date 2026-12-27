import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { DraftExerciseCard } from '@/features/past-workout/draft-exercise-card';
import {
  clearDraft,
  convertDraftUnit,
  copyIntoDraft,
  draftStartedAt,
  setDraftStart,
  startDraft,
  useDraft,
} from '@/features/past-workout/draft-store';
import { validateDraft, type DraftError } from '@/features/past-workout/validate-draft';
import { WhenCard } from '@/features/past-workout/when-card';
import { useSettings } from '@/features/settings/settings-provider';
import {
  loadWorkoutToCopy,
  MAX_PAST_DURATION_MIN,
  MAX_REPS,
  savePastWorkout,
} from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { localDateKey } from '@/utils/time';

/**
 * Enter a workout that already happened. Not the live workout screen: no rest timer, no
 * keep-awake, no PR celebration. Nothing is saved until the user taps Save.
 */
export default function LogPastWorkoutScreen() {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const { settings } = useSettings();
  const { copyFrom } = useLocalSearchParams<{ copyFrom?: string }>();
  const draft = useDraft();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const unit = settings.weightUnit;

  // A fresh draft each time the screen opens; it's dropped when the screen closes.
  // "Log again" opens it with copyFrom: that workout's sets, dated yesterday at the same time.
  useEffect(() => {
    let active = true;
    startDraft(unit);
    if (copyFrom) {
      loadWorkoutToCopy(copyFrom)
        .then((source) => {
          if (!active || !source) return;
          copyIntoDraft(source.exercises, 'replace');
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const sourceStart = new Date(source.startedAt);
          setDraftStart(localDateKey(yesterday), sourceStart.getHours(), sourceStart.getMinutes());
        })
        .catch((e: unknown) => Alert.alert(t('workout.loadError'), String(e)));
    }
    return () => {
      active = false;
      clearDraft();
    };
    // Only on open and close; a unit change is handled below without losing the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    convertDraftUnit(unit);
  }, [unit]);

  if (!draft) return <Screen>{null}</Screen>;

  function describe(problem: DraftError): string {
    switch (problem.kind) {
      case 'future':
        return t('pastWorkout.errors.future');
      case 'endsInFuture':
        return t('pastWorkout.errors.endsInFuture');
      case 'duration':
        return t('pastWorkout.errors.duration', { max: MAX_PAST_DURATION_MIN });
      case 'noSets':
        return t('pastWorkout.errors.noSets');
      case 'set':
        return t('pastWorkout.errors.set', {
          name: problem.exerciseName,
          n: problem.setNumber,
          problem:
            problem.field === 'weight' ? t('workout.invalidWeight') : t('workout.invalidReps', { max: MAX_REPS }),
        });
    }
  }

  async function save() {
    if (!draft || saving) return;
    const result = validateDraft(draft);
    if (!result.ok) {
      setError(describe(result.error));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const id = await savePastWorkout(result.input);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace({ pathname: '/workout/[id]', params: { id } });
    } catch (e) {
      Alert.alert(t('workout.saveError'), String(e));
      setSaving(false);
    }
  }

  const startedAt = draftStartedAt(draft);

  return (
    <Screen>
      <WhenCard draft={draft} />

      {draft.exercises.length === 0 ? (
        <Card>
          <Text style={[typography.body, { color: colors.textMuted }]}>{t('pastWorkout.noExercises')}</Text>
        </Card>
      ) : (
        draft.exercises.map((item) => (
          <DraftExerciseCard key={item.key} item={item} unit={draft.unit} startedAt={startedAt} />
        ))
      )}

      <View style={styles.addButtons}>
        <Button
          title={t('workout.addExercise')}
          variant="secondary"
          onPress={() => router.push('/past-workout/add-exercise')}
        />
        <Button
          title={t('pastWorkout.copyFrom')}
          variant="secondary"
          onPress={() => router.push('/past-workout/copy-from')}
        />
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={[typography.body, styles.center, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
      <Button title={t('pastWorkout.save')} onPress={save} disabled={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  addButtons: { gap: 8 },
});
