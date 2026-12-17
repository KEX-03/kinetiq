import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { TrendChart } from '@/components/trend-chart';
import {
  getExercise,
  loadVariationLinks,
  type Exercise,
  type VariationLinks,
} from '@/features/exercises/exercise-store';
import {
  loadProgress,
  loadRecords,
  type ExerciseRecords,
  type ProgressPoint,
} from '@/features/progress/progress-store';
import { useSettings } from '@/features/settings/settings-provider';
import { typography } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import { formatShortDate } from '@/utils/time';
import { displayWeight } from '@/utils/units';

type Loaded = {
  exercise: Exercise;
  links: VariationLinks;
  progress: ProgressPoint[];
  records: ExerciseRecords;
};

/** Exercise detail: is the user getting stronger? Chart of best est. 1RM per workout plus PRs. */
export default function ExerciseScreen() {
  // workoutId is set when opened from an active workout, so a new variation can join it.
  const { id, workoutId } = useLocalSearchParams<{ id: string; workoutId?: string }>();
  const { t } = useTranslation();
  const [data, setData] = useState<Loaded | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const exercise = await getExercise(id);
        const loaded = exercise
          ? {
              exercise,
              links: await loadVariationLinks(exercise),
              progress: await loadProgress(id),
              records: await loadRecords(id),
            }
          : null;
        if (active) setData(loaded);
      })();
      return () => {
        active = false;
      };
    }, [id]),
  );

  if (data === undefined) return <Screen>{null}</Screen>;

  if (data === null) {
    return (
      <Screen>
        <Card title={t('exercise.notFound')} />
      </Screen>
    );
  }

  const { exercise, links, progress, records } = data;
  const details = [
    t(`muscleGroups.${exercise.muscleGroup}`),
    t(`equipment.${exercise.equipment}`),
    exercise.variationOf ? t('exercises.variationBadge') : exercise.isCustom ? t('exercises.customBadge') : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const keepWorkout = workoutId ? { workoutId } : {};
  const openExercise = (other: Exercise) =>
    router.push({ pathname: '/exercise/[id]', params: { id: other.id, ...keepWorkout } });

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise.name }} />
      <Card title={exercise.name} subtitle={details}>
        <VariationLinksList links={links} onOpen={openExercise} />
        <Button
          title={t('exercise.createVariation')}
          onPress={() =>
            router.push({ pathname: '/exercise/variation/[id]', params: { id: exercise.id, ...keepWorkout } })
          }
        />
        {exercise.isCustom ? (
          <Button
            title={t('exercise.edit')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/exercise/edit/[id]', params: { id: exercise.id } })}
          />
        ) : null}
      </Card>
      <ProgressCard progress={progress} />
      <RecordsCard records={records} />
    </Screen>
  );
}

/** "Variation of X" and the list of this exercise's own variations, each tappable. */
function VariationLinksList({ links, onOpen }: { links: VariationLinks; onOpen: (exercise: Exercise) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (!links.original && links.variations.length === 0) return null;

  const link = (exercise: Exercise) => (
    <Pressable
      key={exercise.id}
      accessibilityRole="link"
      onPress={() => onOpen(exercise)}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Text style={[styles.linkText, { color: colors.text }]}>{exercise.name}</Text>
      <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>
    </Pressable>
  );

  return (
    <View>
      {links.original ? (
        <>
          <Text style={[styles.linkLabel, { color: colors.textMuted }]}>{t('exercise.variationOf')}</Text>
          {link(links.original)}
        </>
      ) : null}
      {links.variations.length > 0 ? (
        <>
          <Text style={[styles.linkLabel, { color: colors.textMuted }]}>{t('exercise.variations')}</Text>
          {links.variations.map(link)}
        </>
      ) : null}
    </View>
  );
}

function ProgressCard({ progress }: { progress: ProgressPoint[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const unitLabel = t(`units.${unit}`);

  // Bodyweight exercises logged without added weight have no meaningful 1RM; chart reps instead.
  const useReps = progress.length > 0 && progress.every((point) => point.bestE1rmKg === 0);
  const values = progress.map((point) =>
    useReps ? point.maxReps : displayWeight(point.bestE1rmKg, unit),
  );
  const title = useReps ? t('progress.mostReps') : t('progress.estimatedMax');

  if (values.length < 2) {
    return (
      <Card title={title}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          {values.length === 0 ? t('progress.noData') : t('progress.needTwo')}
        </Text>
      </Card>
    );
  }

  const first = progress[0];
  const change = Number((values.at(-1)! - values[0]).toFixed(1));
  const changeText = useReps
    ? t('progress.changeReps', { count: change, signed: formatSigned(change) })
    : t('progress.changeWeight', { signed: formatSigned(change), unit: unitLabel });
  const changeColor = change === 0 ? colors.textMuted : colors.text;

  return (
    <Card title={title}>
      <View style={styles.summary}>
        <Text style={[styles.latest, { color: colors.text }]}>
          {useReps ? values.at(-1) : `${values.at(-1)} ${unitLabel}`}
        </Text>
        <Text style={[styles.change, { color: changeColor }]}>
          {t('progress.since', { change: changeText, date: formatShortDate(first.startedAt) })}
        </Text>
      </View>
      <TrendChart
        values={values}
        startLabel={formatShortDate(first.startedAt)}
        endLabel={formatShortDate(progress.at(-1)!.startedAt)}
      />
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        {useReps ? t('progress.repsExplainer') : t('progress.e1rmExplainer')}
      </Text>
    </Card>
  );
}

function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '±0';
}

function RecordsCard({ records }: { records: ExerciseRecords }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const unitLabel = t(`units.${unit}`);
  const weight = (kg: number, decimals = 1) => `${displayWeight(kg, unit, decimals).toLocaleString()} ${unitLabel}`;

  if (!records.heaviest) {
    return (
      <Card title={t('records.title')}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>{t('records.none')}</Text>
      </Card>
    );
  }

  const rows: { label: string; value: string; detail?: string }[] = [];
  if (records.heaviest.weightKg > 0) {
    rows.push({
      label: t('pr.kinds.weight'),
      value: `${weight(records.heaviest.weightKg)} × ${records.heaviest.reps}`,
      detail: formatShortDate(records.heaviest.at),
    });
  }
  if (records.bestE1rm && records.bestE1rm.e1rmKg > 0) {
    rows.push({
      label: t('pr.kinds.e1rm'),
      value: weight(records.bestE1rm.e1rmKg),
      detail: t('records.from', {
        set: `${displayWeight(records.bestE1rm.weightKg, unit)} × ${records.bestE1rm.reps}`,
        date: formatShortDate(records.bestE1rm.at),
      }),
    });
  }
  if (records.bestVolume && records.bestVolume.volumeKg > 0) {
    rows.push({
      label: t('pr.kinds.volume'),
      value: weight(records.bestVolume.volumeKg, 0),
      detail: formatShortDate(records.bestVolume.at),
    });
  }

  return (
    <Card title={t('records.title')}>
      {rows.map((row) => (
        <View key={row.label} style={styles.recordRow}>
          <Text style={[styles.recordLabel, { color: colors.textMuted }]}>{row.label}</Text>
          <View style={styles.recordValue}>
            <Text style={[styles.recordNumber, { color: colors.text }]}>{row.value}</Text>
            {row.detail ? (
              <Text style={[styles.recordDetail, { color: colors.textMuted }]}>{row.detail}</Text>
            ) : null}
          </View>
        </View>
      ))}

      <Text style={[styles.subheading, { color: colors.text }]}>{t('records.repRecords')}</Text>
      {records.repRecords.map((record) => (
        <View key={record.weightKg} style={styles.repRow}>
          <Text style={[styles.repWeight, { color: colors.text }]}>
            {record.weightKg > 0 ? weight(record.weightKg) : t('records.bodyweightOnly')}
          </Text>
          <Text style={[styles.repCount, { color: colors.text }]}>
            {t('records.reps', { count: record.reps })}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  linkLabel: { ...typography.label, marginTop: 4 },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  linkText: { ...typography.statValue, flexShrink: 1 },
  chevron: typography.heading,
  pressed: { opacity: 0.6 },
  hint: typography.body,
  summary: { gap: 4 },
  latest: { ...typography.displayL, fontVariant: ['tabular-nums'] },
  change: typography.bodyStrong,
  recordRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  recordLabel: { ...typography.body, flexShrink: 1 },
  recordValue: { alignItems: 'flex-end', flexShrink: 1 },
  recordNumber: { ...typography.statValue, fontVariant: ['tabular-nums'] },
  recordDetail: typography.caption,
  subheading: { ...typography.label, marginTop: 8 },
  repRow: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 32, alignItems: 'center' },
  repWeight: { ...typography.body, fontVariant: ['tabular-nums'] },
  repCount: { ...typography.statValue, fontVariant: ['tabular-nums'] },
});
