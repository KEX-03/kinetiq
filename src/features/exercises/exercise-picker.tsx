import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { useThemeColors } from '@/components/theme';
import { RestTimerBar } from '@/features/timer/rest-timer-bar';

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
  /** Use raised-surface colors (lighter in dark mode), for when shown as a modal sheet. */
  elevated?: boolean;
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
  elevated = false,
  listHeader,
  onSelect,
  onCreate,
}: ExercisePickerProps) {
  const { t } = useTranslation();
  const colors = useThemeColors({ elevated });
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
      <SafeAreaView edges={topEdges} style={styles.header}>
        {title ? (
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {title}
          </Text>
        ) : null}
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
        renderItem={({ item }) => (
          <ExerciseRow exercise={item} elevated={elevated} onPress={() => onSelect(item)} />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={listHeader}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        ListEmptyComponent={
          exercises === null ? undefined : (
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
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

type ExerciseRowProps = { exercise: Exercise; elevated: boolean; onPress: () => void };

function ExerciseRow({ exercise, elevated, onPress }: ExerciseRowProps) {
  const { t } = useTranslation();
  const colors = useThemeColors({ elevated });
  const details = `${t(`muscleGroups.${exercise.muscleGroup}`)} · ${t(`equipment.${exercise.equipment}`)}`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.fill : colors.card }]}>
      <View style={styles.rowText}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {exercise.name}
        </Text>
        <Text style={[styles.details, { color: colors.textSecondary }]}>{details}</Text>
      </View>
      {exercise.isCustom ? (
        <Text style={[styles.badge, { color: colors.tint, backgroundColor: colors.fill }]}>
          {exercise.variationOf ? t('exercises.variationBadge') : t('exercises.customBadge')}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Separator() {
  const colors = useThemeColors();
  return <View style={[styles.separator, { backgroundColor: colors.fill }]} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1 },
  chips: { gap: 8 },
  row: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600' },
  details: { fontSize: 14 },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  empty: { padding: 24, gap: 16, alignItems: 'center' },
  emptyText: { fontSize: 16, textAlign: 'center' },
});
