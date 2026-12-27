import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { formatMonth, monthOf, monthRange } from '@/features/history/calendar';
import { loadRestDays, loadWorkoutDays } from '@/features/history/history-store';
import { useSettings } from '@/features/settings/settings-provider';
import { LastWorkoutCard } from '@/features/train/last-workout-card';
import { MonthStats } from '@/features/train/month-stats';
import { RecentRecords } from '@/features/train/recent-records';
import { totalsBetween } from '@/features/train/train-stats';
import { loadRecentRecords, loadWorkoutExerciseNames, type RecentRecord } from '@/features/train/train-store';
import { WeekCard } from '@/features/train/week-card';
import { useActiveWorkout } from '@/features/workouts/active-workout-provider';
import { listFinishedWorkouts, type WorkoutSummary } from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { formatClockTime, formatLongDate, localDateKey, parseDateKey } from '@/utils/time';

/** How many recent records to show. */
const RECORDS_SHOWN = 3;

/** Reopen an unfinished workout once per app launch, not every time Train is shown. */
let checkedForResume = false;

function openWorkout(id: string) {
  router.push({ pathname: '/workout/[id]', params: { id } });
}

type Overview = {
  workouts: WorkoutSummary[];
  workoutDays: Map<string, number>;
  restDays: Set<string>;
  lastExerciseNames: string[];
  records: RecentRecord[];
};

async function loadOverview(): Promise<Overview> {
  const [workouts, workoutDays, restDays, records] = await Promise.all([
    listFinishedWorkouts(),
    loadWorkoutDays(),
    loadRestDays(),
    loadRecentRecords(RECORDS_SHOWN),
  ]);
  const lastExerciseNames = workouts[0] ? await loadWorkoutExerciseNames(workouts[0].id) : [];
  return { workouts, workoutDays, restDays, lastExerciseNames, records };
}

/**
 * The Train tab: start or resume a workout, then your streak and week, your last workout, this
 * month's numbers and your latest records. (A training schedule will add today's planned session.)
 */
export default function TrainScreen() {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const { settings } = useSettings();
  const { activeWorkout, startWorkout } = useActiveWorkout();
  const [starting, setStarting] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  // Refreshed when the tab is shown, so the date, week and month roll over after midnight.
  const [now, setNow] = useState(() => Date.now());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setNow(Date.now());
      loadOverview()
        .then((loaded) => {
          if (active) setOverview(loaded);
        })
        .catch((error: unknown) => Alert.alert(t('workout.loadError'), String(error)));
      return () => {
        active = false;
      };
    }, [t]),
  );

  useEffect(() => {
    if (checkedForResume) return;
    checkedForResume = true;
    if (activeWorkout) openWorkout(activeWorkout.id);
  }, [activeWorkout]);

  async function start() {
    setStarting(true);
    try {
      const workout = await startWorkout();
      openWorkout(workout.id);
    } catch (error) {
      Alert.alert(t('workout.saveError'), String(error));
    } finally {
      setStarting(false);
    }
  }

  const today = localDateKey(new Date(now));
  const month = monthOf(new Date(parseDateKey(today)));
  // Plain calculations: the React Compiler memoizes them.
  const calendarData = overview
    ? { workoutDays: overview.workoutDays, restDays: overview.restDays, today }
    : null;
  const { start: monthStart, end: monthEnd } = monthRange(month);
  const monthTotals = overview ? totalsBetween(overview.workouts, monthStart, monthEnd) : null;
  const lastWorkout = overview?.workouts[0] ?? null;

  return (
    <Screen>
      <ScreenHeader label={formatLongDate(now)} title={t('today.title')} />

      {activeWorkout ? (
        <Card
          variant="filled"
          title={t('today.inProgress')}
          subtitle={t('workout.startedAt', { time: formatClockTime(activeWorkout.startedAt) })}>
          <View style={styles.actions}>
            <Button title={t('today.resumeWorkout')} onPress={() => openWorkout(activeWorkout.id)} />
            <Button
              title={t('pastWorkout.logPast')}
              variant="ghost"
              onPress={() => router.push('/past-workout/new')}
            />
          </View>
        </Card>
      ) : (
        <Card variant="filled" title={t('today.subtitle')}>
          <View style={styles.actions}>
            <Button title={t('today.startWorkout')} onPress={start} disabled={starting} />
            <Button
              title={t('pastWorkout.logPast')}
              variant="ghost"
              onPress={() => router.push('/past-workout/new')}
            />
          </View>
        </Card>
      )}

      {overview && calendarData && monthTotals ? (
        lastWorkout ? (
          <View style={styles.cards}>
            <WeekCard data={calendarData} onPress={() => router.navigate('/history')}>
              <MonthStats monthName={formatMonth(month)} totals={monthTotals} unit={settings.weightUnit} />
            </WeekCard>
            <LastWorkoutCard
              workout={lastWorkout}
              exerciseNames={overview.lastExerciseNames}
              today={today}
              onOpen={() => openWorkout(lastWorkout.id)}
              onLogAgain={() =>
                router.push({ pathname: '/past-workout/new', params: { copyFrom: lastWorkout.id } })
              }
            />
            <RecentRecords
              records={overview.records}
              unit={settings.weightUnit}
              onOpen={(id) => router.push({ pathname: '/exercise/[id]', params: { id } })}
            />
          </View>
        ) : (
          <Text style={[typography.body, { color: colors.textMuted }]}>{t('train.firstWorkoutHint')}</Text>
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The text button sits close under the main one: they are one choice.
  actions: { gap: 4 },
  cards: { gap: 12 },
});
