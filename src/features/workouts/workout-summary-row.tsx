import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/features/settings/settings-provider';
import { useTheme } from '@/theme/use-theme';
import { formatClockTime, formatDate, formatShortDate } from '@/utils/time';
import { displayWeight } from '@/utils/units';

import { durationMinutes, type WorkoutSummary } from './workout-store';

type WorkoutSummaryRowProps = { workout: WorkoutSummary; onPress: () => void };

/**
 * One finished workout in a list: its name (or the date when unnamed), time and duration, then
 * totals. A named workout's date moves into the totals line.
 */
export function WorkoutSummaryRow({ workout, onPress }: WorkoutSummaryRowProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const volume = displayWeight(workout.volumeKg, unit, 0).toLocaleString();
  const minutes = durationMinutes(workout);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowTop}>
        <Text numberOfLines={1} style={[typography.statValue, styles.date, { color: colors.text }]}>
          {workout.name ?? formatDate(workout.startedAt)}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {minutes === null
            ? t('history.timeNoDuration', { time: formatClockTime(workout.startedAt) })
            : t('history.timeAndDuration', { time: formatClockTime(workout.startedAt), minutes })}
        </Text>
      </View>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {[
          workout.name ? formatShortDate(workout.startedAt) : null,
          t('history.exerciseCount', { count: workout.exerciseCount }),
          t('history.setCount', { count: workout.setCount }),
          t('history.volume', { volume, unit: t(`units.${unit}`) }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </Pressable>
  );
}

/** Line between rows of a workout list. */
export function WorkoutListSeparator() {
  const { colors, hairline } = useTheme();
  return <View style={{ height: hairline, backgroundColor: colors.border }} />;
}

const styles = StyleSheet.create({
  row: { paddingVertical: 16, gap: 4, minHeight: 72, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  date: { flexShrink: 1 },
});
