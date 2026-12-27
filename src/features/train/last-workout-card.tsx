import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { durationMinutes, type WorkoutSummary } from '@/features/workouts/workout-store';
import { useTheme } from '@/theme/use-theme';
import { formatClockTime, formatDate, formatShortDate, localDateKey, parseDateKey } from '@/utils/time';

type Props = {
  workout: WorkoutSummary;
  exerciseNames: string[];
  today: string;
  onOpen: () => void;
  onLogAgain: () => void;
};

/** The most recent finished workout in a surface card, with a compact "Log again" button. */
export function LastWorkoutCard({ workout, exerciseNames, today, onOpen, onLogAgain }: Props) {
  const { t } = useTranslation();
  const { colors, typography, spacing, radius } = useTheme();
  const minutes = durationMinutes(workout);
  const daysAgo = Math.round(
    (parseDateKey(today) - parseDateKey(localDateKey(new Date(workout.startedAt)))) / (24 * 60 * 60 * 1000),
  );
  const ago =
    daysAgo <= 0
      ? t('train.agoToday')
      : daysAgo === 1
        ? t('train.agoYesterday')
        : t('train.agoDays', { count: daysAgo });
  const facts = [
    workout.name ? formatShortDate(workout.startedAt) : null,
    formatClockTime(workout.startedAt),
    minutes === null ? null : t('train.minutes', { minutes }),
    t('history.setCount', { count: workout.setCount }),
  ].filter(Boolean);
  const subline = (workout.name ? workout.note : null) ?? exerciseNames.join(', ');

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card },
      ]}>
      <Text style={[typography.label, { color: colors.textMuted }]}>
        {`${t('train.lastWorkout')} · ${ago}`}
      </Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}>
          <Text numberOfLines={1} style={[typography.statValue, { color: colors.text }]}>
            {workout.name ?? formatDate(workout.startedAt)}
          </Text>
          {/* A named workout shows its note; otherwise (or without a note) the exercises. */}
          {subline ? (
            <Text numberOfLines={1} style={[typography.body, { color: colors.textSecondary }]}>
              {subline}
            </Text>
          ) : null}
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            {facts.join(' · ')}
          </Text>
        </Pressable>
        {workout.setCount > 0 ? (
          <Button
            title={t('train.logAgain')}
            accessibilityHint={t('pastWorkout.logAgain')}
            variant="secondary"
            onPress={onLogAgain}
            style={styles.again}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  details: { flex: 1, gap: 4, minHeight: 44 },
  pressed: { opacity: 0.6 },
  again: { paddingHorizontal: 16 },
});
