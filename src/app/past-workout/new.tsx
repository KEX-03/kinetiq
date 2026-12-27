import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
  setDraftDetails,
  setDraftWhen,
  startDraft,
  useDraft,
} from '@/features/past-workout/draft-store';
import { validateDraft, type DraftError } from '@/features/past-workout/validate-draft';
import { WhenCard } from '@/features/past-workout/when-card';
import { confirmNoOverlap, describeWhenError } from '@/features/past-workout/when-checks';
import { useSettings } from '@/features/settings/settings-provider';
import { WorkoutNameFields } from '@/features/workouts/workout-name-fields';
import {
  loadRecentWorkoutNames,
  loadWorkoutToCopy,
  MAX_REPS,
  savePastWorkout,
} from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { confirmAsync } from '@/utils/confirm';
import { localDateKey } from '@/utils/time';

/**
 * Enter a workout that already happened. Not the live workout screen: no rest timer, no
 * keep-awake, no PR celebration. Nothing is saved until the user taps Save.
 */
export default function LogPastWorkoutScreen() {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const { settings } = useSettings();
  const { copyFrom, date } = useLocalSearchParams<{ copyFrom?: string; date?: string }>();
  const draft = useDraft();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  /** Set once the workout is saved or the user chose to discard it, so leaving isn't blocked. */
  const [leaving, setLeaving] = useState(false);
  /** Blocks a second save while the first is still checking or writing (state updates too late). */
  const busy = useRef(false);
  const unit = settings.weightUnit;
  const hasContent =
    (draft?.exercises.length ?? 0) > 0 || !!draft?.nameText.trim() || !!draft?.noteText.trim();

  // Back button, back gesture or header back with exercises entered: ask before throwing them away.
  const disablePrevention = usePreventRemove(hasContent && !leaving, ({ repeat }) => {
    Alert.alert(t('pastWorkout.discardTitle'), t('pastWorkout.discardMessage'), [
      { text: t('pastWorkout.keepEditing'), style: 'cancel' },
      {
        text: t('workout.discard'),
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]);
  });

  // A fresh draft each time the screen opens; it's dropped when the screen closes.
  // "Log again" opens it with copyFrom: that workout's sets, dated yesterday at the same time.
  // The History calendar opens it with date: an earlier day (today keeps the "an hour ago" default).
  useEffect(() => {
    let active = true;
    startDraft(unit);
    // Opened from an empty day on the History calendar: that day, at the default time of day.
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date < localDateKey()) setDraftWhen({ date });
    if (copyFrom) {
      loadWorkoutToCopy(copyFrom)
        .then((source) => {
          if (!active || !source) return;
          copyIntoDraft(source.exercises, 'replace', source.name);
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const sourceStart = new Date(source.startedAt);
          setDraftWhen({
            date: localDateKey(yesterday),
            hour: sourceStart.getHours(),
            minute: sourceStart.getMinutes(),
          });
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

  useEffect(() => {
    loadRecentWorkoutNames()
      .then(setSuggestions)
      .catch(() => {}); // suggestions are optional
  }, []);

  if (!draft) return <Screen>{null}</Screen>;

  function describe(problem: DraftError): string {
    switch (problem.kind) {
      case 'noSets':
        return t('pastWorkout.errors.noSets');
      case 'set':
        return t('pastWorkout.errors.set', {
          name: problem.exerciseName,
          n: problem.setNumber,
          problem:
            problem.field === 'weight' ? t('workout.invalidWeight') : t('workout.invalidReps', { max: MAX_REPS }),
        });
      default:
        return describeWhenError(t, problem);
    }
  }

  async function save() {
    if (!draft || busy.current) return;
    busy.current = true;
    setSaving(true);
    let saved = false;
    try {
      // Checked against the time of the tap, so a draft opened before midnight is still checked right.
      const result = validateDraft(draft);
      if (!result.ok) {
        setError(describe(result.error));
        return;
      }
      setError(null);
      if (
        result.skipped.length > 0 &&
        !(await confirmAsync(
          t('pastWorkout.skippedTitle', { count: result.skipped.length }),
          t('pastWorkout.skippedMessage', { names: result.skipped.join(', '), count: result.skipped.length }),
          { confirm: t('pastWorkout.save'), cancel: t('common.cancel') },
        ))
      ) {
        return;
      }
      if (!(await confirmNoOverlap(t, result.input.startedAt, result.input.durationMin))) return;

      const id = await savePastWorkout(result.input);
      saved = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setLeaving(true);
      disablePrevention();
      router.replace({ pathname: '/workout/[id]', params: { id } });
    } catch (e) {
      Alert.alert(t('workout.saveError'), String(e));
    } finally {
      busy.current = false;
      if (!saved) setSaving(false);
    }
  }

  const startedAt = draftStartedAt(draft);

  return (
    <Screen>
      <WorkoutNameFields
        name={draft.nameText}
        note={draft.noteText}
        onChangeName={(nameText) => setDraftDetails({ nameText })}
        onChangeNote={(noteText) => setDraftDetails({ noteText })}
        suggestions={suggestions}
      />
      <WhenCard value={draft} onChange={setDraftWhen} />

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
