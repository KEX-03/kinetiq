import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { NumberInput } from '@/components/number-input';
import { celebratePr } from '@/features/progress/celebrate';
import { findPrs, type PrKind } from '@/features/progress/records';
import { useSettings } from '@/features/settings/settings-provider';
import { useRestTimer } from '@/features/timer/rest-timer-provider';
import { useTheme } from '@/theme/use-theme';
import { displayWeight, parseDecimal, toKg, weightStep, type WeightUnit } from '@/utils/units';

import {
  deleteSet,
  logSet,
  MAX_REPS,
  MAX_WEIGHT_KG,
  removeExerciseFromWorkout,
  updateSet,
  type PreviousSet,
  type WorkoutExercise,
  type WorkoutSet,
} from './workout-store';

type ExerciseBlockProps = {
  workoutId: string;
  item: WorkoutExercise;
  unit: WeightUnit;
  /** Active workouts can log new sets; finished ones can only edit existing sets. */
  isActive: boolean;
  /** Only one block in a workout shows its entry area at a time. */
  expanded: boolean;
  /** Asks the screen to make this block the expanded one. */
  onExpand: () => void;
  /** Called after every write so the screen reloads from the database. */
  onChanged: () => Promise<void>;
};

type Mode = { kind: 'new' } | { kind: 'edit'; set: WorkoutSet; index: number };

const CELEBRATION_MS = 5000;

/** Values to pre-fill for set number `index`: last time's matching set, else this workout's last set. */
function prefillFor(item: WorkoutExercise, index: number): PreviousSet | undefined {
  return item.previous[index] ?? item.sets.at(-1) ?? item.previous.at(-1);
}

export function ExerciseBlock({
  workoutId,
  item,
  unit,
  isActive,
  expanded,
  onExpand,
  onChanged,
}: ExerciseBlockProps) {
  const { t } = useTranslation();
  const { colors, typography, radius, hairline } = useTheme();
  const { settings } = useSettings();
  const { startRest } = useRestTimer();
  const unitLabel = t(`units.${unit}`);
  // Bodyweight exercises log reps only; weight is optional added load (e.g. weighted pull-ups).
  const isBodyweight = item.exercise.equipment === 'bodyweight';

  function weightToText(weightKg: number): string {
    return isBodyweight && weightKg === 0 ? '' : String(displayWeight(weightKg, unit));
  }

  const initial = prefillFor(item, item.sets.length);
  const [mode, setMode] = useState<Mode>({ kind: 'new' });
  const [weightText, setWeightText] = useState(initial ? weightToText(initial.weightKg) : '');
  const [repsText, setRepsText] = useState(initial ? String(initial.reps) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Records broken by the set just logged; shown briefly as a banner. */
  const [newPrs, setNewPrs] = useState<PrKind[]>([]);

  useEffect(() => {
    if (newPrs.length === 0) return;
    const timeout = setTimeout(() => setNewPrs([]), CELEBRATION_MS);
    return () => clearTimeout(timeout);
  }, [newPrs]);

  function fill(values: PreviousSet | undefined) {
    if (!values) return;
    setWeightText(weightToText(values.weightKg));
    setRepsText(String(values.reps));
  }

  function formatSet(values: PreviousSet | undefined): string {
    if (!values) return '—';
    if (isBodyweight && values.weightKg === 0) return t('workout.repsOnly', { count: values.reps });
    return `${displayWeight(values.weightKg, unit)} × ${values.reps}`;
  }

  /** Validates the inputs; returns kg and reps, or shows an error and returns null. */
  function readInputs(): { weightKg: number; reps: number } | null {
    const weight = isBodyweight && weightText.trim() === '' ? 0 : parseDecimal(weightText);
    const reps = parseDecimal(repsText);
    if (weight === null || toKg(weight, unit) > MAX_WEIGHT_KG) {
      setError(t('workout.invalidWeight'));
      return null;
    }
    if (reps === null || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS) {
      setError(t('workout.invalidReps', { max: MAX_REPS }));
      return null;
    }
    setError(null);
    return { weightKg: toKg(weight, unit), reps };
  }

  async function run(action: () => Promise<void>) {
    setSaving(true);
    try {
      await action();
      await onChanged();
    } catch (e) {
      Alert.alert(t('workout.saveError'), String(e));
    } finally {
      setSaving(false);
    }
  }

  function log() {
    const values = readInputs();
    if (!values) return;
    // Same check the screen uses for badges, so the celebration always matches the badge.
    const brokenRecords = findPrs(item.history, [...item.sets, values]).at(-1) ?? [];
    run(async () => {
      await logSet(workoutId, item.exercise.id, values.weightKg, values.reps);
      if (brokenRecords.length > 0) {
        celebratePr();
        setNewPrs(brokenRecords);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      startRest(settings.restSeconds);
      // Next set: pre-fill with last time's matching set, or keep what was just logged.
      fill(item.previous[item.sets.length + 1]);
    });
  }

  function resetEntry() {
    setMode({ kind: 'new' });
    setError(null);
    fill(prefillFor(item, item.sets.length));
  }

  function expandForNewSet() {
    resetEntry();
    onExpand();
  }

  function startEdit(set: WorkoutSet, index: number) {
    onExpand();
    setMode({ kind: 'edit', set, index });
    setError(null);
    fill(set);
  }

  function saveEdit(set: WorkoutSet) {
    const values = readInputs();
    if (!values) return;
    run(async () => {
      await updateSet(set.id, values.weightKg, values.reps);
      resetEntry();
    });
  }

  function confirmDelete(set: WorkoutSet, index: number) {
    Alert.alert(t('workout.deleteSetTitle', { n: index + 1 }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await deleteSet(set.id);
            resetEntry();
          }),
      },
    ]);
  }

  function confirmRemoveExercise() {
    Alert.alert(
      t('workout.removeExerciseTitle', { name: item.exercise.name }),
      t('workout.removeExerciseMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('workout.removeExercise'),
          style: 'destructive',
          onPress: () => run(() => removeExerciseFromWorkout(item.id, workoutId, item.exercise.id)),
        },
      ],
    );
  }

  // An edit left open in a block that has since collapsed is ignored.
  const editing = expanded && mode.kind === 'edit' ? mode : null;
  const showEntry = expanded && (isActive || editing !== null);
  const nextSetNumber = item.sets.length + 1;
  const entryTitle = editing
    ? t('workout.editingSet', { n: editing.index + 1 })
    : t('workout.setN', { n: nextSetNumber });
  const entryPrevious = editing ? item.previous[editing.index] : item.previous[item.sets.length];
  const weightLabel = isBodyweight ? t('workout.addedWeight', { unit: unitLabel }) : unitLabel;

  // The block being logged into is the screen's one filled module; the rest sit on the background.
  const highlighted = expanded && isActive;
  // Edited set row: contrast with whatever the block sits on.
  const editingFill = highlighted ? colors.background : colors.surface;

  return (
    <Card variant={highlighted ? 'filled' : 'plain'}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="link"
          style={({ pressed }) => [styles.titleButton, pressed && styles.pressed]}
          onPress={() =>
            router.push({
              pathname: '/exercise/[id]',
              // Lets "Create variation" put the new exercise into this workout.
              params: isActive ? { id: item.exercise.id, workoutId } : { id: item.exercise.id },
            })
          }>
          <Text style={[typography.heading, styles.title, { color: colors.text }]}>{item.exercise.name}</Text>
          <Text style={[typography.heading, { color: colors.textMuted }]}>›</Text>
        </Pressable>
        {isActive ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('workout.removeExercise')}
            onPress={confirmRemoveExercise}
            hitSlop={8}
            style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
            <Text style={[typography.bodyStrong, { color: colors.danger }]}>{t('workout.remove')}</Text>
          </Pressable>
        ) : null}
      </View>

      {item.sets.length > 0 ? (
        <View>
          <View style={[styles.tableRow, styles.headerRow, { borderBottomColor: colors.border, borderBottomWidth: hairline }]}>
            <Text style={[typography.label, styles.colSet, { color: colors.textMuted }]}>
              {t('workout.colSet')}
            </Text>
            <Text style={[typography.label, styles.colWide, { color: colors.textMuted }]}>
              {t('workout.colPrevious')}
            </Text>
            <Text style={[typography.label, styles.colWide, { color: colors.textMuted }]}>
              {t('workout.colWeightReps', { unit: unitLabel })}
            </Text>
          </View>
          {item.sets.map((set, index) => (
            <Pressable
              key={set.id}
              accessibilityRole="button"
              accessibilityHint={t('workout.tapToEdit')}
              onPress={() => startEdit(set, index)}
              style={[
                styles.tableRow,
                styles.setRow,
                { borderRadius: radius.media },
                editing?.set.id === set.id && { backgroundColor: editingFill },
              ]}>
              <Text style={[typography.statValue, styles.colSet, styles.numbers, { color: colors.textMuted }]}>
                {index + 1}
              </Text>
              <Text style={[typography.body, styles.colWide, styles.numbers, { color: colors.textMuted }]}>
                {formatSet(item.previous[index])}
              </Text>
              <View style={[styles.colWide, styles.resultCell]}>
                <Text style={[typography.statValue, styles.numbers, { color: colors.text }]}>{formatSet(set)}</Text>
                {item.prsBySetId[set.id]?.length ? (
                  <View accessible accessibilityLabel={t('pr.badgeLabel')} style={styles.prMark}>
                    <View style={[styles.prDot, { backgroundColor: colors.accent }]} />
                    <Text style={[typography.label, { color: colors.text }]}>{t('pr.badge')}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {newPrs.length > 0 ? (
        <View
          accessibilityRole="alert"
          style={[styles.celebration, { borderColor: colors.border, borderRadius: radius.media }]}>
          <View style={styles.prMark}>
            <View style={[styles.prDot, { backgroundColor: colors.accent }]} />
            <Text style={[typography.label, { color: colors.text }]}>{t('pr.newTitle')}</Text>
          </View>
          <Text style={[typography.statValue, { color: colors.text }]}>
            {newPrs.map((kind) => t(`pr.kinds.${kind}`)).join(' · ')}
          </Text>
        </View>
      ) : null}

      {showEntry ? (
        <View style={[styles.entry, { borderTopColor: colors.border, borderTopWidth: hairline }]}>
          <View style={styles.entryHeader}>
            <Text style={[typography.subheading, { color: colors.text }]}>{entryTitle}</Text>
            <Text style={[typography.caption, styles.entryPrevious, { color: colors.textMuted }]}>
              {t('workout.previousValue', { value: formatSet(entryPrevious) })}
            </Text>
          </View>

          <NumberInput
            value={weightText}
            onChangeText={setWeightText}
            step={weightStep(unit)}
            allowDecimals
            label={weightLabel}
            decreaseLabel={t('workout.decreaseWeight', { step: weightStep(unit), unit: unitLabel })}
            increaseLabel={t('workout.increaseWeight', { step: weightStep(unit), unit: unitLabel })}
          />
          <NumberInput
            value={repsText}
            onChangeText={setRepsText}
            step={1}
            label={t('workout.reps')}
            decreaseLabel={t('workout.decreaseReps')}
            increaseLabel={t('workout.increaseReps')}
          />

          {error ? (
            <Text accessibilityRole="alert" style={[typography.body, styles.center, { color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          {editing ? (
            <View style={styles.editButtons}>
              <Button title={t('common.save')} onPress={() => saveEdit(editing.set)} disabled={saving} />
              <View style={styles.editSecondary}>
                <Button
                  title={t('common.cancel')}
                  variant="secondary"
                  onPress={resetEntry}
                  style={styles.flex}
                />
                <Button
                  title={t('common.delete')}
                  variant="destructive"
                  onPress={() => confirmDelete(editing.set, editing.index)}
                  disabled={saving}
                  style={styles.flex}
                />
              </View>
            </View>
          ) : (
            <Button title={t('workout.logSet')} onPress={log} disabled={saving} />
          )}
        </View>
      ) : null}

      {isActive && !expanded ? (
        <Button
          title={t('workout.logSetN', { n: nextSetNumber })}
          variant="secondary"
          onPress={expandForNewSet}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleButton: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flexShrink: 1 },
  removeButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  pressed: { opacity: 0.6 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  headerRow: { paddingBottom: 8 },
  setRow: { minHeight: 48 },
  colSet: { width: 40 },
  colWide: { flex: 1 },
  numbers: { fontVariant: ['tabular-nums'] },
  resultCell: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prMark: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prDot: { width: 7, height: 7, borderRadius: 4 },
  celebration: { padding: 16, borderWidth: 1, gap: 6 },
  entry: { gap: 16, paddingTop: 16 },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  entryPrevious: { flexShrink: 1, textAlign: 'right' },
  center: { textAlign: 'center' },
  editButtons: { gap: 8 },
  editSecondary: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
