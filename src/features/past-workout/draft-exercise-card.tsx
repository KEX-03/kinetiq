import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { loadHistoryBefore } from '@/features/progress/progress-store';
import { EMPTY_HISTORY, findPrs, type ExerciseHistory, type PrKind } from '@/features/progress/records';
import { parseSetInput } from '@/features/workouts/set-input';
import { getPreviousSets, type PreviousSet } from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { displayWeight, type WeightUnit } from '@/utils/units';

import {
  addDraftSet,
  removeDraftExercise,
  removeDraftSet,
  replaceDraftSets,
  updateDraftSet,
  type DraftExercise,
  type DraftSet,
} from './draft-store';
import { isBlankSet } from './validate-draft';

type DraftExerciseCardProps = {
  item: DraftExercise;
  unit: WeightUnit;
  /** The draft's start time; "last time" and records are looked up before it. */
  startedAt: number;
};

/** One exercise in a past workout: quick set rows with last time's values as hints. */
export function DraftExerciseCard({ item, unit, startedAt }: DraftExerciseCardProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const [previous, setPrevious] = useState<PreviousSet[]>([]);
  const [history, setHistory] = useState<ExerciseHistory>(EMPTY_HISTORY);
  const exerciseId = item.exercise.id;
  const isBodyweight = item.exercise.equipment === 'bodyweight';
  const unitLabel = t(`units.${unit}`);

  // Earlier workouts depend on the chosen date, so look them up again when it changes.
  useEffect(() => {
    let active = true;
    (async () => {
      const position = { startedAt };
      const sets = await getPreviousSets(exerciseId, position);
      const bests = await loadHistoryBefore(exerciseId, position);
      if (active) {
        setPrevious(sets);
        setHistory(bests);
      }
    })().catch(() => {
      // Hints only; entering sets still works without them.
    });
    return () => {
      active = false;
    };
  }, [exerciseId, startedAt]);

  function weightText(weightKg: number): string {
    return isBodyweight && weightKg === 0 ? '' : String(displayWeight(weightKg, unit));
  }

  function formatSet(set: PreviousSet): string {
    if (isBodyweight && set.weightKg === 0) return t('workout.repsOnly', { count: set.reps });
    return `${displayWeight(set.weightKg, unit)} × ${set.reps}`;
  }

  // PR badges: valid rows, in order, checked against workouts before this date.
  const parsed = item.sets.map((set) => parseSetInput(set.weightText, set.repsText, unit, isBodyweight));
  const valid = parsed.flatMap((result, index) => (result.ok ? [{ index, ...result }] : []));
  const prs = findPrs(history, valid);
  const prsByIndex = new Map(valid.map((entry, i) => [entry.index, prs[i]]));

  const hasEntries = item.sets.some((set) => !isBlankSet(set));

  function fillFromLastTime() {
    const fill = () =>
      replaceDraftSets(
        item.key,
        previous.map((set) => ({ weightText: weightText(set.weightKg), repsText: String(set.reps) })),
      );
    if (!hasEntries) return fill();
    Alert.alert(t('pastWorkout.fillTitle'), t('pastWorkout.fillMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('pastWorkout.fill'), onPress: fill },
    ]);
  }

  function confirmRemove() {
    if (!hasEntries) return removeDraftExercise(item.key);
    Alert.alert(t('workout.removeExerciseTitle', { name: item.exercise.name }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('workout.removeExercise'), style: 'destructive', onPress: () => removeDraftExercise(item.key) },
    ]);
  }

  return (
    <Card>
      <View style={styles.header}>
        <Text style={[typography.heading, styles.title, { color: colors.text }]}>{item.exercise.name}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('workout.removeExercise')}
          onPress={confirmRemove}
          hitSlop={8}
          style={({ pressed }) => [styles.removeExercise, pressed && styles.pressed]}>
          <Text style={[typography.bodyStrong, { color: colors.danger }]}>{t('workout.remove')}</Text>
        </Pressable>
      </View>

      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {previous.length > 0
          ? t('pastWorkout.lastTime', { sets: previous.map(formatSet).join(' · ') })
          : t('pastWorkout.noLastTime')}
      </Text>

      {item.sets.length > 0 ? (
        <View style={styles.table}>
          <View style={styles.row}>
            <Text style={[typography.label, styles.colSet, { color: colors.textMuted }]}>{t('workout.colSet')}</Text>
            <Text style={[typography.label, styles.colInput, { color: colors.textMuted }]}>
              {isBodyweight ? t('pastWorkout.addedUnit', { unit: unitLabel }) : unitLabel}
            </Text>
            <Text style={[typography.label, styles.colInput, { color: colors.textMuted }]}>{t('workout.reps')}</Text>
            <View style={styles.colRemove} />
          </View>
          {item.sets.map((set, index) => (
            <SetRow
              key={set.key}
              set={set}
              index={index}
              exerciseKey={item.key}
              hint={previous[index]}
              hintWeight={previous[index] ? weightText(previous[index].weightKg) : ''}
              prs={prsByIndex.get(index) ?? []}
              invalid={!isBlankSet(set) && !parsed[index].ok}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button title={t('pastWorkout.addSet')} variant="secondary" onPress={() => addDraftSet(item.key)} style={styles.flex} />
        {previous.length > 0 ? (
          <Button title={t('pastWorkout.fill')} variant="secondary" onPress={fillFromLastTime} style={styles.flex} />
        ) : null}
      </View>
    </Card>
  );
}

type SetRowProps = {
  set: DraftSet;
  index: number;
  exerciseKey: string;
  /** Last time's matching set, shown as placeholders. */
  hint: PreviousSet | undefined;
  hintWeight: string;
  prs: PrKind[];
  invalid: boolean;
};

function SetRow({ set, index, exerciseKey, hint, hintWeight, prs, invalid }: SetRowProps) {
  const { t } = useTranslation();
  const { colors, typography, radius } = useTheme();
  const inputStyle = [
    typography.heading,
    styles.input,
    {
      color: colors.text,
      backgroundColor: colors.surface,
      borderRadius: radius.media,
      borderColor: invalid ? colors.danger : colors.surface,
    },
  ];

  return (
    <View style={styles.row}>
      <View style={styles.colSet}>
        <Text style={[typography.statValue, styles.numbers, { color: colors.textMuted }]}>{index + 1}</Text>
        {prs.length > 0 ? (
          <View accessible accessibilityLabel={t('pr.badgeLabel')} style={styles.prMark}>
            <View style={[styles.prDot, { backgroundColor: colors.accent }]} />
            <Text style={[typography.label, { color: colors.text }]}>{t('pr.badge')}</Text>
          </View>
        ) : null}
      </View>
      <TextInput
        value={set.weightText}
        onChangeText={(weightText) => updateDraftSet(exerciseKey, set.key, { weightText })}
        keyboardType="decimal-pad"
        selectTextOnFocus
        accessibilityLabel={t('pastWorkout.setWeight', { n: index + 1 })}
        placeholder={hintWeight || '—'}
        placeholderTextColor={colors.textMuted}
        style={[inputStyle, styles.colInput]}
      />
      <TextInput
        value={set.repsText}
        onChangeText={(repsText) => updateDraftSet(exerciseKey, set.key, { repsText })}
        keyboardType="number-pad"
        selectTextOnFocus
        accessibilityLabel={t('pastWorkout.setReps', { n: index + 1 })}
        placeholder={hint ? String(hint.reps) : '—'}
        placeholderTextColor={colors.textMuted}
        style={[inputStyle, styles.colInput]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('pastWorkout.deleteSet', { n: index + 1 })}
        onPress={() => removeDraftSet(exerciseKey, set.key)}
        style={({ pressed }) => [styles.colRemove, styles.removeSet, pressed && styles.pressed]}>
        <Text style={[typography.heading, { color: colors.textMuted }]}>×</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  removeExercise: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  pressed: { opacity: 0.6 },
  table: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colSet: { width: 40, gap: 2 },
  colInput: { flex: 1, textAlign: 'center' },
  colRemove: { width: 44 },
  input: { height: 52, paddingVertical: 0, lineHeight: undefined, borderWidth: 1, fontVariant: ['tabular-nums'] },
  removeSet: { height: 44, alignItems: 'center', justifyContent: 'center' },
  numbers: { fontVariant: ['tabular-nums'] },
  prMark: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  prDot: { width: 7, height: 7, borderRadius: 4 },
  actions: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
