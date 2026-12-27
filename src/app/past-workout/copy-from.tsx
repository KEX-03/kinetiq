import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { copyIntoDraft, useDraft } from '@/features/past-workout/draft-store';
import {
  listFinishedWorkouts,
  loadWorkoutToCopy,
  type WorkoutSummary,
  type WorkoutToCopy,
} from '@/features/workouts/workout-store';
import { WorkoutListSeparator, WorkoutSummaryRow } from '@/features/workouts/workout-summary-row';
import { useTheme } from '@/theme/use-theme';

/** Modal: pick a finished workout whose exercises and sets start the past workout being entered. */
export default function CopyFromWorkoutScreen() {
  const { t } = useTranslation();
  const { colors, typography, spacing } = useTheme();
  const draft = useDraft();
  const [workouts, setWorkouts] = useState<WorkoutSummary[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [copying, setCopying] = useState(false);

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

  function copy(source: WorkoutToCopy, mode: 'replace' | 'add') {
    copyIntoDraft(source.exercises, mode, source.name);
    router.back();
  }

  async function select(workout: WorkoutSummary) {
    if (copying) return;
    setCopying(true);
    let source: WorkoutToCopy | null;
    try {
      source = await loadWorkoutToCopy(workout.id);
    } catch (error) {
      Alert.alert(t('workout.loadError'), String(error));
      setCopying(false);
      return;
    }
    setCopying(false);
    if (!source || source.exercises.length === 0) {
      Alert.alert(t('pastWorkout.copyEmpty'));
      return;
    }

    const chosen = source;
    if (!draft || draft.exercises.length === 0) return copy(chosen, 'replace');
    Alert.alert(t('pastWorkout.copyTitle'), t('pastWorkout.copyMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('pastWorkout.copyAdd'), onPress: () => copy(chosen, 'add') },
      { text: t('pastWorkout.copyReplace'), style: 'destructive', onPress: () => copy(chosen, 'replace') },
    ]);
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={workouts ?? []}
      keyExtractor={(workout) => workout.id}
      renderItem={({ item }) => <WorkoutSummaryRow workout={item} onPress={() => select(item)} />}
      ItemSeparatorComponent={WorkoutListSeparator}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: spacing.screen }}
      ListHeaderComponent={
        <View style={{ marginBottom: spacing.small }}>
          <Text style={[typography.body, { color: colors.textMuted }]}>{t('pastWorkout.copyHint')}</Text>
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
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', paddingVertical: 32 },
});
