import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  currentStreak,
  dayStatus,
  firstWorkoutDay,
  weekDays,
  weekStart,
  type CalendarData,
  type DayStatus,
} from '@/features/history/calendar';
import { useTheme } from '@/theme/use-theme';
import { formatWith, parseDateKey } from '@/utils/time';

type Props = { data: CalendarData; onPress: () => void; children?: ReactNode };

/**
 * This week and the streak, with the same day marks as the History calendar, in one surface card.
 * Anything passed as children (the month numbers) goes below a hairline in the same card.
 */
export function WeekCard({ data, onPress, children }: Props) {
  const { t } = useTranslation();
  const { colors, typography, spacing, radius, hairline } = useTheme();
  const days = useMemo(() => weekDays(data.today, weekStart()), [data.today]);
  const firstWorkout = useMemo(() => firstWorkoutDay(data.workoutDays), [data.workoutDays]);
  const streak = useMemo(() => currentStreak(data), [data]);
  const weekWorkouts = days.reduce((total, key) => total + (data.workoutDays.get(key) ?? 0), 0);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        t('history.streakA11y', { count: streak }),
        t('train.weekWorkouts', { count: weekWorkouts }),
        t('train.openHistory'),
      ].join('. ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card },
        pressed && styles.pressed,
      ]}>
      <View style={styles.header}>
        <Text style={[typography.label, { color: colors.textMuted }]}>{t('train.thisWeek')}</Text>
        {streak > 0 ? (
          <Text style={[typography.bodyStrong, styles.numbers, { color: colors.text }]}>
            {t('train.streakShort', { count: streak })}
          </Text>
        ) : null}
      </View>

      <View style={styles.strip} importantForAccessibility="no-hide-descendants">
        {days.map((key) => (
          <WeekDay
            key={key}
            dayKey={key}
            status={dayStatus(key, data, firstWorkout)}
            isToday={key === data.today}
            isFuture={key > data.today}
          />
        ))}
      </View>

      {children ? (
        <View style={[styles.below, { borderTopWidth: hairline, borderColor: colors.border }]}>
          {children}
        </View>
      ) : null}
    </Pressable>
  );
}

type WeekDayProps = { dayKey: string; status: DayStatus; isToday: boolean; isFuture: boolean };

function WeekDay({ dayKey, status, isToday, isFuture }: WeekDayProps) {
  const { colors, typography } = useTheme();
  const isWorkout = status === 'workout';
  const textColor = isWorkout
    ? colors.onPrimary
    : isFuture || status === 'missed'
      ? colors.textMuted
      : colors.text;
  const borderColor = isWorkout
    ? colors.primary
    : status === 'rest'
      ? colors.borderStrong
      : isToday
        ? colors.text
        : colors.surface;

  return (
    <View style={styles.day}>
      <Text style={[typography.label, { color: colors.textMuted }]}>
        {formatWith(parseDateKey(dayKey), { weekday: 'narrow' })}
      </Text>
      {/* Same style props on every render and a remount when the look changes: see DayCell. */}
      <View
        key={`${status}-${isToday}`}
        style={[
          styles.circle,
          { backgroundColor: isWorkout ? colors.primary : colors.surface, borderColor },
        ]}>
        <Text
          style={[
            isWorkout || isToday ? typography.captionStrong : typography.caption,
            { color: textColor },
          ]}>
          {Number(dayKey.slice(8))}
        </Text>
      </View>
      <View
        style={[styles.dash, { backgroundColor: status === 'missed' ? colors.borderStrong : colors.surface }]}
      />
    </View>
  );
}

const DAY_SIZE = 34;

const styles = StyleSheet.create({
  root: { gap: 14 },
  pressed: { opacity: 0.6 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  below: { paddingTop: 16 },
  numbers: { fontVariant: ['tabular-nums'] },
  strip: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  circle: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dash: { width: 12, height: 2, borderRadius: 1 },
});
