import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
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
  /**
   * Name and note as typed. Read from the database when the screen comes into view (the finish
   * prompt may have changed them), never on the reloads after logging a set, so typing isn't lost.
   */
  const [details, setDetails] = useState<Details | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  /** What the database holds, to skip saving unchanged text. */
  const saved = useRef<Details | null>(null);
  /** Latest typed values, for saving when the screen goes out of view. */
  const latest = useRef<Details | null>(null);

  const reload = useCallback(
    async (readDetails = false) => {
      const loaded = await loadWorkout(id);
      setWorkout(loaded);
      if (loaded && (readDetails || saved.current === null)) {
        const initial = { name: loaded.name ?? '', note: loaded.note ?? '' };
        saved.current = initial;
        latest.current = initial;
        setDetails(initial);
      }
    },
    [id],
  );

  const saveDetails = useCallback(
    async (next: Details) => {
      const before = saved.current;
      if (before && before.name.trim() === next.name.trim() && before.note.trim() === next.note.trim())
        return;
      saved.current = next;
      await updateWorkoutDetails(id, next.name, next.note);
    },
    [id],
  );

  useFocusEffect(
    useCallback(() => {
      reload(true).catch((error: unknown) => Alert.alert(t('workout.loadError'), String(error)));
      loadRecentWorkoutNames()
        .then(setSuggestions)
        .catch(() => {}); // suggestions are optional
      // Leaving (back, or opening another screen) doesn't always blur the field first: save here too.
      return () => {
        if (latest.current) saveDetails(latest.current).catch(() => {});
      };
    }, [reload, saveDetails, t]),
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

  async function confirmFinish() {
    if (setCount === 0) {
      Alert.alert(t('workout.emptyTitle'), t('workout.emptyMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('workout.discard'), style: 'destructive', onPress: () => remove() },
      ]);
      return;
    }
    if (latest.current) await saveDetails(latest.current);
    // No name yet: a sheet asks for one (Android alerts can't hold a text field).
    if (!latest.current?.name.trim()) {
      router.push({ pathname: '/workout/finish/[id]', params: { id: current.id } });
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
      : durationMinutes({
          startedAt: current.startedAt,
          finishedAt: current.finishedAt,
          loggedAt: current.loggedAt,
        });
  const summary = isActive
    ? t('workout.startedAt', { time })
    : minutes === null
      ? t('workout.finishedSummaryNoDuration', { time, count: setCount })
      : t('workout.finishedSummary', { time, minutes, count: setCount });
  // The name as typed, so titles follow along; a named workout's date moves to the subtitle.
  const name = details?.name.trim() ?? '';
  const date = formatDate(current.startedAt);
  const subtitle = name && !isActive ? `${date} · ${summary}` : summary;

  return (
    <Screen>
      <Stack.Screen options={{ title: name || (isActive ? t('workout.activeTitle') : date) }} />
      <Card title={name || (isActive ? t('workout.inProgress') : date)} subtitle={subtitle} />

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
