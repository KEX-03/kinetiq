import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ANDROID_TOP_EDGES } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { addMonths, formatMonth, isSameMonth, monthOf, monthRange, type Month } from '@/features/history/calendar';
import { loadWorkoutDays } from '@/features/history/history-store';
import { MonthCalendar } from '@/features/history/month-calendar';
import { RestTimerBar } from '@/features/timer/rest-timer-bar';
import { listFinishedWorkouts, type WorkoutSummary } from '@/features/workouts/workout-store';
import { WorkoutListSeparator, WorkoutSummaryRow } from '@/features/workouts/workout-summary-row';
import { useTheme } from '@/theme/use-theme';
import { formatLongDate, localDateKey, parseDateKey } from '@/utils/time';

const NO_DAYS = new Map<string, number>();

type Loaded = { workouts: WorkoutSummary[]; workoutDays: Map<string, number> };

/** Month calendar of training days, then the workouts of that month (or of the tapped day). */
export default function HistoryScreen() {
  const { t } = useTranslation();
  const { colors, typography, spacing } = useTheme();
  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState(false);
  // Refreshed whenever the tab is shown, so the calendar rolls over at midnight.
  const [today, setToday] = useState(() => localDateKey());
  const [month, setMonth] = useState<Month>(() => monthOf(new Date()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setToday(localDateKey());
      Promise.all([listFinishedWorkouts(), loadWorkoutDays()])
        .then(([workouts, workoutDays]) => {
          if (active) setData({ workouts, workoutDays });
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const currentMonth = monthOf(new Date(parseDateKey(today)));
  const visible = useMemo(() => {
    if (!data) return [];
    const { start, end } = monthRange(month);
    return data.workouts.filter((workout) =>
      selectedDay
        ? localDateKey(new Date(workout.startedAt)) === selectedDay
        : workout.startedAt >= start && workout.startedAt < end,
    );
  }, [data, month, selectedDay]);

  function changeMonth(step: -1 | 1) {
    setSelectedDay(null);
    setMonth((value) => addMonths(value, step));
  }

  function toggleDay(key: string) {
    setSelectedDay((value) => (value === key ? null : key));
  }

  const emptyText = loadError
    ? t('history.loadError')
    : data?.workouts.length === 0
      ? t('history.empty')
      : selectedDay
        ? t('history.dayEmpty')
        : t('history.monthEmpty', { month: formatMonth(month) });

  return (
    <SafeAreaView edges={ANDROID_TOP_EDGES} style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={visible}
        keyExtractor={(workout) => workout.id}
        renderItem={({ item }) => (
          <WorkoutSummaryRow
            workout={item}
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: item.id } })}
          />
        )}
        ItemSeparatorComponent={WorkoutListSeparator}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: spacing.screen }}
        ListHeaderComponent={
          <View style={{ marginBottom: spacing.small, gap: spacing.section }}>
            <View style={{ gap: spacing.group }}>
              <ScreenHeader title={t('history.title')} />
              <Button
                title={t('pastWorkout.logPast')}
                variant="secondary"
                onPress={() => router.push('/past-workout/new')}
              />
            </View>
            <MonthCalendar
              month={month}
              today={today}
              workoutDays={data?.workoutDays ?? NO_DAYS}
              selectedDay={selectedDay}
              canGoForward={!isSameMonth(month, currentMonth)}
              onDayPress={toggleDay}
              onMonthChange={changeMonth}
            />
            <View style={styles.listHeader}>
              <Text style={[typography.label, styles.listTitle, { color: colors.textMuted }]}>
                {selectedDay ? formatLongDate(parseDateKey(selectedDay)) : formatMonth(month)}
              </Text>
              {selectedDay ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSelectedDay(null)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('history.showMonth')}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          data === null && !loadError ? undefined : (
            <Text style={[typography.body, styles.empty, { color: colors.textMuted }]}>{emptyText}</Text>
          )
        }
      />
      <RestTimerBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { textAlign: 'center', paddingVertical: 32 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  listTitle: { flexShrink: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
