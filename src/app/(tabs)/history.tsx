import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ANDROID_TOP_EDGES } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { RestTimerBar } from '@/features/timer/rest-timer-bar';
import { listFinishedWorkouts, type WorkoutSummary } from '@/features/workouts/workout-store';
import { WorkoutListSeparator, WorkoutSummaryRow } from '@/features/workouts/workout-summary-row';
import { useTheme } from '@/theme/use-theme';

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

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { textAlign: 'center', paddingVertical: 32 },
});
