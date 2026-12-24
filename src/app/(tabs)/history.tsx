import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ANDROID_TOP_EDGES } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { useSettings } from '@/features/settings/settings-provider';
import { RestTimerBar } from '@/features/timer/rest-timer-bar';
import { durationMinutes, listFinishedWorkouts, type WorkoutSummary } from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { formatClockTime, formatDate } from '@/utils/time';
import { displayWeight } from '@/utils/units';

export default function HistoryScreen() {
  const { t } = useTranslation();
  const { colors, typography, spacing } = useTheme();
  const [workouts, setWorkouts] = useState<WorkoutSummary[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listFinishedWorkouts()
        .then((list) => {
          if (active) setWorkouts(list);
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <SafeAreaView edges={ANDROID_TOP_EDGES} style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={workouts ?? []}
        keyExtractor={(workout) => workout.id}
        renderItem={({ item }) => <WorkoutRow workout={item} />}
        ItemSeparatorComponent={Hairline}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: spacing.screen }}
        ListHeaderComponent={
          <View style={{ marginBottom: spacing.small, gap: spacing.group }}>
            <ScreenHeader title={t('history.title')} />
            <Button
              title={t('pastWorkout.logPast')}
              variant="secondary"
              onPress={() => router.push('/past-workout/new')}
            />
          </View>
        }
        ListEmptyComponent={
          workouts === null && !loadError ? undefined : (
            <Text style={[typography.body, styles.empty, { color: colors.textMuted }]}>
              {loadError ? t('history.loadError') : t('history.empty')}
            </Text>
          )
        }
      />
      <RestTimerBar />
    </SafeAreaView>
  );
}

function Hairline() {
  const { colors, hairline } = useTheme();
  return <View style={{ height: hairline, backgroundColor: colors.border }} />;
}

function WorkoutRow({ workout }: { workout: WorkoutSummary }) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const volume = displayWeight(workout.volumeKg, unit, 0).toLocaleString();
  const minutes = durationMinutes(workout);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/workout/[id]', params: { id: workout.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowTop}>
        <Text style={[typography.statValue, styles.date, { color: colors.text }]}>
          {formatDate(workout.startedAt)}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {minutes === null
            ? t('history.timeNoDuration', { time: formatClockTime(workout.startedAt) })
            : t('history.timeAndDuration', { time: formatClockTime(workout.startedAt), minutes })}
        </Text>
      </View>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {[
          t('history.exerciseCount', { count: workout.exerciseCount }),
          t('history.setCount', { count: workout.setCount }),
          t('history.volume', { volume, unit: t(`units.${unit}`) }),
        ].join(' · ')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { textAlign: 'center', paddingVertical: 32 },
  row: { paddingVertical: 16, gap: 4, minHeight: 72, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  date: { flexShrink: 1 },
});
