import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StepButton } from '@/components/stepper';
import { useTheme } from '@/theme/use-theme';
import { formatLongDate, parseDateKey } from '@/utils/time';

import { dayStatus, formatMonth, monthGrid, weekdayLabels, weekStart, type DayStatus, type Month } from './calendar';

type Props = {
  month: Month;
  /** Today's key (YYYY-MM-DD). */
  today: string;
  /** Finished workouts per day. */
  workoutDays: Map<string, number>;
  selectedDay: string | null;
  canGoForward: boolean;
  onDayPress: (key: string) => void;
  onMonthChange: (step: -1 | 1) => void;
};

/** Month grid for the History tab: which days you trained. */
export function MonthCalendar({
  month,
  today,
  workoutDays,
  selectedDay,
  canGoForward,
  onDayPress,
  onMonthChange,
}: Props) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const firstDay = useMemo(() => weekStart(), []);
  const labels = useMemo(() => weekdayLabels(firstDay), [firstDay]);
  const weeks = useMemo(() => monthGrid(month, firstDay), [month, firstDay]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <StepButton
          symbol="‹"
          accessibilityLabel={t('history.previousMonth')}
          disabled={false}
          onPress={() => onMonthChange(-1)}
        />
        <Text accessibilityRole="header" style={[typography.heading, styles.title, { color: colors.text }]}>
          {formatMonth(month)}
        </Text>
        <StepButton
          symbol="›"
          accessibilityLabel={t('history.nextMonth')}
          disabled={!canGoForward}
          onPress={() => onMonthChange(1)}
        />
      </View>

      <View style={styles.week} importantForAccessibility="no-hide-descendants">
        {labels.map((label, index) => (
          <Text key={index} style={[typography.label, styles.weekday, { color: colors.textMuted }]}>
            {label}
          </Text>
        ))}
      </View>

      {weeks.map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map((key, column) =>
            key ? (
              <DayCell
                key={key}
                dayKey={key}
                status={dayStatus(key, workoutDays)}
                count={workoutDays.get(key) ?? 0}
                isToday={key === today}
                isFuture={key > today}
                selected={key === selectedDay}
                onPress={onDayPress}
              />
            ) : (
              <View key={`empty-${column}`} style={styles.cell} />
            ),
          )}
        </View>
      ))}

      <View style={styles.legend} importantForAccessibility="no-hide-descendants">
        <View style={[styles.legendMark, { backgroundColor: colors.primary }]} />
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('history.legendWorkout')}</Text>
      </View>
    </View>
  );
}

type DayCellProps = {
  dayKey: string;
  status: DayStatus;
  count: number;
  isToday: boolean;
  isFuture: boolean;
  selected: boolean;
  onPress: (key: string) => void;
};

function DayCell({ dayKey, status, count, isToday, isFuture, selected, onPress }: DayCellProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const day = Number(dayKey.slice(8));
  const isWorkout = status === 'workout';

  const textColor = isWorkout ? colors.onPrimary : isFuture ? colors.textMuted : colors.text;
  const description = [
    formatLongDate(parseDateKey(dayKey)),
    isToday ? t('history.a11yToday') : null,
    isWorkout ? t('history.a11yWorkouts', { count }) : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description}
      accessibilityState={{ selected, disabled: !isWorkout }}
      disabled={!isWorkout}
      onPress={() => onPress(dayKey)}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
      {/*
        Every day gets the same style props from the first render; only the colours differ.
        Android can draw a rounded view square when a background is added after it first
        appeared, so the key also remounts the circle when the day's look changes.
      */}
      <View
        key={`${status}-${isToday}`}
        style={[
          styles.circle,
          {
            backgroundColor: isWorkout ? colors.primary : colors.background,
            borderColor: isWorkout ? colors.primary : isToday ? colors.text : colors.background,
          },
        ]}>
        <Text
          style={[
            isWorkout || isToday ? typography.bodyStrong : typography.body,
            styles.number,
            { color: textColor },
          ]}>
          {day}
        </Text>
      </View>
      <View style={[styles.selectedBar, selected && { backgroundColor: colors.text }]} />
    </Pressable>
  );
}

const DAY_SIZE = 40;

const styles = StyleSheet.create({
  root: { gap: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  title: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 4 },
  cell: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  pressed: { opacity: 0.6 },
  // Exactly half the size, so the circle is round on every Android version.
  circle: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontVariant: ['tabular-nums'] },
  selectedBar: { width: 16, height: 2, borderRadius: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  legendMark: { width: 10, height: 10, borderRadius: 5 },
});
