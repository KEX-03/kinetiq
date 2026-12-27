import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ANDROID_TOP_EDGES } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { useTabBarHeight } from '@/components/tab-bar-space';
import { formatMonth, monthOf, monthRange, type DayStatus, type Month } from '@/features/history/calendar';
import { loadRestDays, loadWorkoutDays, markRestDay, unmarkRestDay } from '@/features/history/history-store';
import { MonthCalendar } from '@/features/history/month-calendar';
import { RestTimerBar } from '@/features/timer/rest-timer-bar';
import { listFinishedWorkouts, type WorkoutSummary } from '@/features/workouts/workout-store';
import { WorkoutListSeparator, WorkoutSummaryRow } from '@/features/workouts/workout-summary-row';
import { useTheme } from '@/theme/use-theme';
import { formatLongDate, localDateKey, parseDateKey } from '@/utils/time';

const NO_DAYS = new Map<string, number>();
const NO_REST_DAYS = new Set<string>();

type Loaded = { workouts: WorkoutSummary[]; workoutDays: Map<string, number>; restDays: Set<string> };

/** Month calendar of training days, then the workouts of that month (or of the tapped day). */
export default function HistoryScreen() {
  const { t } = useTranslation();
  const { colors, typography, spacing } = useTheme();
  const tabBarHeight = useTabBarHeight();
  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState(false);
  // Refreshed whenever the tab is shown, so the calendar rolls over at midnight.
  const [today, setToday] = useState(() => localDateKey());
  const [month, setMonth] = useState<Month>(() => monthOf(new Date()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const navigation = useNavigation();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setToday(localDateKey());
      Promise.all([listFinishedWorkouts(), loadWorkoutDays(), loadRestDays()])
        .then(([workouts, workoutDays, restDays]) => {
          if (active) setData({ workouts, workoutDays, restDays });
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  // The list follows the calendar a moment later, so a month change shows the new grid first.
  const listMonth = useDeferredValue(month);
  const listDay = useDeferredValue(selectedDay);
  const visible = useMemo(() => {
    if (!data) return [];
    const { start, end } = monthRange(listMonth);
    return data.workouts.filter((workout) =>
      listDay
        ? localDateKey(new Date(workout.startedAt)) === listDay
        : workout.startedAt >= start && workout.startedAt < end,
    );
  }, [data, listMonth, listDay]);

  function changeMonth(value: Month) {
    setSelectedDay(null);
    setMonth(value);
  }

  const calendarData = useMemo(
    () => ({ workoutDays: data?.workoutDays ?? NO_DAYS, restDays: data?.restDays ?? NO_REST_DAYS, today }),
    [data, today],
  );

  async function changeRestDay(key: string, rest: boolean) {
    try {
      if (rest) await markRestDay(key);
      else await unmarkRestDay(key);
      const restDays = await loadRestDays();
      setData((value) => (value ? { ...value, restDays } : value));
      Haptics.selectionAsync().catch(() => {});
    } catch (e) {
      Alert.alert(t('history.restDayError'), String(e));
    }
  }

  function logOn(key: string) {
    router.push({ pathname: '/past-workout/new', params: { date: key } });
  }

  /** A training day filters the list; an empty or rest day offers to mark it or log a workout on it. */
  function onDayPress(key: string, status: DayStatus) {
    if (status === 'workout') {
      setSelectedDay((value) => (value === key ? null : key));
      return;
    }
    if (key > today) return;
    const isRest = status === 'rest';
    Alert.alert(
      formatLongDate(parseDateKey(key)),
      isRest ? t('history.restDayMessage') : undefined,
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('pastWorkout.logPast'), onPress: () => logOn(key) },
        isRest
          ? {
              text: t('history.removeRestDay'),
              style: 'destructive',
              onPress: () => changeRestDay(key, false),
            }
          : { text: t('history.markRestDay'), onPress: () => changeRestDay(key, true) },
      ],
      { cancelable: true },
    );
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
        contentContainerStyle={{ padding: spacing.screen, paddingBottom: spacing.screen + tabBarHeight }}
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
              data={calendarData}
              selectedDay={selectedDay}
              onDayPress={onDayPress}
              onMonthChange={changeMonth}
              // A swipe that starts on the calendar changes month, never the tab.
              onTouchingChange={(touching) => navigation.setOptions({ swipeEnabled: !touching })}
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
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>
                    {t('history.showMonth')}
                  </Text>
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
