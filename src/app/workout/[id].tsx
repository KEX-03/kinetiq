import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { useSettings } from '@/features/settings/settings-provider';
import { useRestTimer } from '@/features/timer/rest-timer-provider';
import { useActiveWorkout } from '@/features/workouts/active-workout-provider';
import { ExerciseBlock } from '@/features/workouts/exercise-block';
import { WorkoutNameFields } from '@/features/workouts/workout-name-fields';
import {
  deleteWorkout,
  durationMinutes,
  finishWorkout,
  loadRecentWorkoutNames,
  loadWorkout,
  updateWorkoutDetails,
  type WorkoutDetail,
} from '@/features/workouts/workout-store';
import { formatClockTime, formatDate } from '@/utils/time';

type Details = { name: string; note: string };

/** Active workout (log sets) or a finished one (review and edit sets). */
export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { refreshActiveWorkout } = useActiveWorkout();
  const { skipRest } = useRestTimer();
  const [workout, setWorkout] = useState<WorkoutDetail | null | undefined>(undefined);
  /** The one exercise card showing its entry area. Unset means "the newest exercise". */
  const [expandedId, setExpandedId] = useState<string | null>(null);
  /** Name and note as typed. Taken from the first load only, so reloads never overwrite typing. */
  const [details, setDetails] = useState<Details | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  /** What the database holds, to skip saving unchanged text. */
  const saved = useRef<Details | null>(null);
  /** Latest typed values, for saving when the screen closes. */
  const latest = useRef<Details | null>(null);

  const reload = useCallback(async () => {
    const loaded = await loadWorkout(id);
    setWorkout(loaded);
    if (loaded && saved.current === null) {
      const initial = { name: loaded.name ?? '', note: loaded.note ?? '' };
      saved.current = initial;
      latest.current = initial;
      setDetails(initial);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      reload().catch((error: unknown) => Alert.alert(t('workout.loadError'), String(error)));
      loadRecentWorkoutNames()
        .then(setSuggestions)
        .catch(() => {}); // suggestions are optional
    }, [reload, t]),
  );

  const saveDetails = useCallback(
    async (next: Details) => {
      const before = saved.current;
      if (before && before.name.trim() === next.name.trim() && before.note.trim() === next.note.trim()) return;
      saved.current = next;
      await updateWorkoutDetails(id, next.name, next.note);
    },
    [id],
  );

  // Typing then leaving with the back button doesn't always blur the field first: save on close too.
  useEffect(
    () => () => {
      if (latest.current) saveDetails(latest.current).catch(() => {});
    },
    [saveDetails],
  );

  function changeDetails(next: Details) {
    latest.current = next;
    setDetails(next);
  }

  if (workout === undefined) return <Screen>{null}</Screen>;

  if (workout === null) {
    return (
      <Screen>
        <Card title={t('workout.notFound')} />
      </Screen>
    );
  }

  const current = workout;
  const isActive = current.finishedAt === null;
  const setCount = current.exercises.reduce((total, item) => total + item.sets.length, 0);
  const effectiveExpandedId = current.exercises.some((item) => item.id === expandedId)
    ? expandedId
    : (current.exercises.at(-1)?.id ?? null);

  async function finish() {
    skipRest();
    if (latest.current) await saveDetails(latest.current);
    await finishWorkout(current.id);
    await refreshActiveWorkout();
    await reload(); // stay here to show the finished summary
  }

  async function remove() {
    if (isActive) skipRest();
    await deleteWorkout(current.id);
    await refreshActiveWorkout();
    router.back();
  }

  function confirmFinish() {
    if (setCount === 0) {
      Alert.alert(t('workout.emptyTitle'), t('workout.emptyMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('workout.discard'), style: 'destructive', onPress: () => remove() },
      ]);
      return;
    }
    Alert.alert(t('workout.finishTitle'), t('workout.finishMessage', { count: setCount }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('workout.finish'), onPress: () => finish() },
    ]);
  }

  function confirmDelete() {
    const title = isActive ? t('workout.discardTitle') : t('workout.deleteTitle');
    Alert.alert(title, t('workout.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: isActive ? t('workout.discard') : t('common.delete'),
        style: 'destructive',
        onPress: () => remove(),
      },
    ]);
  }

  const time = formatClockTime(current.startedAt);
  const minutes =
    current.finishedAt === null
      ? null
      : durationMinutes({ startedAt: current.startedAt, finishedAt: current.finishedAt, loggedAt: current.loggedAt });
  const subtitle = isActive
    ? t('workout.startedAt', { time })
    : minutes === null
      ? t('workout.finishedSummaryNoDuration', { time, count: setCount })
      : t('workout.finishedSummary', { time, minutes, count: setCount });

  return (
    <Screen>
      <Stack.Screen
        options={{ title: isActive ? t('workout.activeTitle') : formatDate(current.startedAt) }}
      />
      <Card
        title={isActive ? t('workout.inProgress') : formatDate(current.startedAt)}
        subtitle={subtitle}
      />

      {details ? (
        <WorkoutNameFields
          name={details.name}
          note={details.note}
          onChangeName={(name) => changeDetails({ ...details, name })}
          onChangeNote={(note) => changeDetails({ ...details, note })}
          onDone={(name, note) => {
            saveDetails({ name, note }).catch((error: unknown) =>
              Alert.alert(t('workout.saveError'), String(error)),
            );
          }}
          suggestions={suggestions}
        />
      ) : null}

      {current.exercises.map((item) => (
        <ExerciseBlock
          key={item.id}
          workoutId={current.id}
          item={item}
          unit={settings.weightUnit}
          isActive={isActive}
          expanded={item.id === effectiveExpandedId}
          onExpand={() => setExpandedId(item.id)}
          onChanged={reload}
        />
      ))}

      {isActive ? (
        <>
          <Button
            title={t('workout.addExercise')}
            variant="secondary"
            onPress={() => {
              setExpandedId(null); // the newly added exercise opens when we come back
              router.push({ pathname: '/workout/add-exercise', params: { workoutId: current.id } });
            }}
          />
          <Button title={t('workout.finish')} onPress={confirmFinish} />
          <Button title={t('workout.discard')} variant="destructive" onPress={confirmDelete} />
        </>
      ) : (
        <>
          <Button
            title={t('pastWorkout.editTime')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/workout/edit-time/[id]', params: { id: current.id } })}
          />
          {setCount > 0 ? (
            <Button
              title={t('pastWorkout.logAgain')}
              variant="secondary"
              onPress={() => router.push({ pathname: '/past-workout/new', params: { copyFrom: current.id } })}
            />
          ) : null}
          <Button title={t('workout.deleteWorkout')} variant="destructive" onPress={confirmDelete} />
        </>
      )}
    </Screen>
  );
}
