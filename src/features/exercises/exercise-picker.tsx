import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { useTabBarHeight } from '@/components/tab-bar-space';
import { RestTimerBar } from '@/features/timer/rest-timer-bar';
import { useTheme } from '@/theme/use-theme';

import {
  listExercises,
  matchesSearch,
  MUSCLE_GROUPS,
  type Exercise,
  type MuscleGroup,
} from './exercise-store';

export type CreatePrefill = { name: string; muscleGroup: MuscleGroup | null };

type ExercisePickerProps = {
  /** Optional heading above the search box (used when shown as a modal without a header). */
  title?: string;
  /**
   * Safe-area edges to pad at the top. Defaults to ['top'] for full screens (tabs). An iOS sheet
   * already starts below the status bar, so modals pass ANDROID_TOP_EDGES instead.
   */
  topEdges?: Edge[];
  /** Content that scrolls above the exercise list (e.g. a link to body weight). */
  listHeader?: ReactElement;
  onSelect: (exercise: Exercise) => void;
  /** Called when the user wants a custom exercise; prefilled from the current search and filter. */
  onCreate: (prefill: CreatePrefill) => void;
};

/** Searchable, filterable list of every exercise. Reloads whenever its screen regains focus. */
export function ExercisePicker({
  title,
  topEdges = ['top'],
  listHeader,
  onSelect,
  onCreate,
}: ExercisePickerProps) {
  const { t } = useTranslation();
  const { colors, typography, spacing } = useTheme();
  const tabBarHeight = useTabBarHeight();
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<MuscleGroup | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listExercises()
        .then((list) => {
          if (active) setExercises(list);
        })
        .catch((error: unknown) => {
          if (active) setLoadError(String(error));
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const visible = (exercises ?? []).filter(
    (exercise) => (group === null || exercise.muscleGroup === group) && matchesSearch(exercise, query),
  );
  const create = () => onCreate({ name: query.trim(), muscleGroup: group });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeAreaView
        edges={topEdges}
        style={[styles.header, { paddingHorizontal: spacing.screen, gap: spacing.group }]}>
        {title ? <ScreenHeader title={title} /> : null}
        <View style={styles.searchRow}>
          <TextField
            containerStyle={styles.search}
            value={query}
            onChangeText={setQuery}
            placeholder={t('exercises.searchPlaceholder')}
            accessibilityLabel={t('exercises.searchPlaceholder')}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
          <Button
            title={t('exercises.new')}
            variant="secondary"
            accessibilityLabel={t('exercises.createCustom')}
            onPress={create}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}>
          <Chip label={t('exercises.all')} selected={group === null} onPress={() => setGroup(null)} />
          {MUSCLE_GROUPS.map((muscle) => (
            <Chip
              key={muscle}
              label={t(`muscleGroups.${muscle}`)}
              selected={group === muscle}
              onPress={() => setGroup(group === muscle ? null : muscle)}
            />
          ))}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        data={visible}
        keyExtractor={(exercise) => exercise.id}
        renderItem={({ item }) => <ExerciseRow exercise={item} onPress={() => onSelect(item)} />}
        ItemSeparatorComponent={Separator}
        // Search and filters only apply to exercises, so the header steps aside while they're used.
        ListHeaderComponent={query.trim() === '' && group === null ? listHeader : undefined}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarHeight }}
        ListEmptyComponent={
          exercises === null ? undefined : (
            <View style={[styles.empty, { padding: spacing.screen }]}>
              <Text style={[typography.body, styles.center, { color: colors.textMuted }]}>
                {loadError ? t('exercises.loadError') : t('exercises.noResults')}
              </Text>
              {loadError ? null : (
                <Button
                  title={
                    query.trim()
                      ? t('exercises.createNamed', { name: query.trim() })
                      : t('exercises.createCustom')
                  }
                  onPress={create}
                />
              )}
            </View>
          )
        }
      />
      <RestTimerBar />
    </View>
  );
}

type ExerciseRowProps = { exercise: Exercise; onPress: () => void };

function ExerciseRow({ exercise, onPress }: ExerciseRowProps) {
  const { t } = useTranslation();
  const { colors, typography, spacing } = useTheme();
  // DESIGN.md: no coloured badges, so "Custom" / "Variation" joins the metadata line.
  const kind = exercise.variationOf
    ? t('exercises.variationBadge')
    : exercise.isCustom
      ? t('exercises.customBadge')
      : null;
  const details = [t(`muscleGroups.${exercise.muscleGroup}`), t(`equipment.${exercise.equipment}`), kind]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { paddingHorizontal: spacing.screen }, pressed && styles.pressed]}>
      <Text style={[typography.statValue, { color: colors.text }]} numberOfLines={2}>
        {exercise.name}
      </Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{details}</Text>
    </Pressable>
  );
}

function Separator() {
  const { colors, hairline, spacing } = useTheme();
  return <View style={{ height: hairline, marginLeft: spacing.screen, backgroundColor: colors.border }} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 16, paddingBottom: 16 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1 },
  chips: { gap: 8 },
  row: { minHeight: 64, paddingVertical: 10, justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.6 },
  empty: { gap: 16, alignItems: 'center' },
  center: { textAlign: 'center' },
});
