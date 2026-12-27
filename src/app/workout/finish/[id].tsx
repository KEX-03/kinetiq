import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { useRestTimer } from '@/features/timer/rest-timer-provider';
import { useActiveWorkout } from '@/features/workouts/active-workout-provider';
import { WorkoutNameFields } from '@/features/workouts/workout-name-fields';
import {
  finishWorkout,
  loadFinishInfo,
  loadRecentWorkoutNames,
  updateWorkoutDetails,
  type FinishInfo,
} from '@/features/workouts/workout-store';

/**
 * Modal: finish a workout that has no name yet, with a chance to name it first.
 * Opened by Finish on the workout screen; a named workout gets a plain confirmation instead.
 */
export default function FinishWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { refreshActiveWorkout } = useActiveWorkout();
  const { skipRest } = useRestTimer();
  const [info, setInfo] = useState<FinishInfo | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  /** Blocks a second tap while the first is still writing (state updates too late). */
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    Promise.all([loadFinishInfo(id), loadRecentWorkoutNames()])
      .then(([loaded, names]) => {
        if (!active) return;
        // Gone or already finished (e.g. finished on another screen): nothing to do here.
        if (!loaded || loaded.finished) {
          router.back();
          return;
        }
        setInfo(loaded);
        setName(loaded.name ?? '');
        setNote(loaded.note ?? '');
        setSuggestions(names);
      })
      .catch((error: unknown) => Alert.alert(t('workout.loadError'), String(error)));
    return () => {
      active = false;
    };
  }, [id, t]);

  async function finish(withName: boolean) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await updateWorkoutDetails(id, withName ? name : '', note);
      skipRest();
      await finishWorkout(id);
      await refreshActiveWorkout();
      router.back(); // the workout screen shows the finished summary
    } catch (error) {
      Alert.alert(t('workout.saveError'), String(error));
      busy.current = false;
      setSaving(false);
    }
  }

  if (!info) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <Card
        title={t('workout.finishTitle')}
        subtitle={`${t('workout.finishMessage', { count: info.setCount })} ${t('workout.finishNameHint')}`}
      />
      <WorkoutNameFields
        name={name}
        note={note}
        onChangeName={setName}
        onChangeNote={setNote}
        suggestions={suggestions}
      />
      <View style={styles.actions}>
        <Button
          title={t('workout.finish')}
          onPress={() => finish(true)}
          disabled={saving || name.trim() === ''}
        />
        <Button
          title={t('workout.finishWithoutName')}
          variant="ghost"
          onPress={() => finish(false)}
          disabled={saving}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 4 },
});
