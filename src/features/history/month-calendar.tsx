import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { StepButton } from '@/components/stepper';
import { useTheme } from '@/theme/use-theme';
import { formatLongDate, parseDateKey } from '@/utils/time';

import {
  addMonths,
  currentStreak,
  dayStatus,
  firstWorkoutDay,
  formatMonth,
  monthGrid,
  monthOf,
  monthsBetween,
  summarizeMonth,
  weekdayLabels,
  weekStart,
  type CalendarData,
  type DayStatus,
  type Month,
} from './calendar';
import { MonthSummary } from './month-summary';

/** How far back the calendar goes (further if the first workout is older). */
const YEARS_BACK = 10;
/** Every month is drawn with 6 week rows so all pages have the same height. */
const WEEK_ROWS = 6;

type Props = {
  month: Month;
  data: CalendarData;
  selectedDay: string | null;
  onDayPress: (key: string, status: DayStatus) => void;
  onMonthChange: (month: Month) => void;
  /**
   * True while a finger is on the month pages, false when it lifts. The History tab uses this to
   * stop a swipe that starts on the calendar from switching tabs.
   */
  onTouchingChange?: (touching: boolean) => void;
};

/**
 * Month calendar for the History tab: training days, rest days and missed days.
 * The months are a horizontal, paged list: swiping is native scrolling, and the months next to
 * the visible one are already drawn, so changing month doesn't wait for anything to render.
 */
export function MonthCalendar({
  month,
  data,
  selectedDay,
  onDayPress,
  onMonthChange,
  onTouchingChange,
}: Props) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  // Exact width of the visible area, measured on layout (null until then). Pages use this exact
  // value, not a rounded one: the list opens ~120 months in, so even a fraction of a pixel per page
  // would add up and shift the days out of line with the weekday letters.
  const [width, setWidth] = useState<number | null>(null);
  const listRef = useRef<FlatList<Month>>(null);

  const firstDay = useMemo(() => weekStart(), []);
  const labels = useMemo(() => weekdayLabels(firstDay), [firstDay]);
  const firstWorkout = useMemo(() => firstWorkoutDay(data.workoutDays), [data.workoutDays]);

  // Every month from the start up to the current one; the list ends there, so no future months.
  const current = monthOf(new Date(parseDateKey(data.today)));
  const months = useMemo(() => {
    let start = addMonths(current, -(YEARS_BACK * 12 - 1));
    if (firstWorkout) {
      const firstMonth = monthOf(new Date(parseDateKey(firstWorkout)));
      if (monthsBetween(firstMonth, start) > 0) start = firstMonth;
    }
    return Array.from({ length: monthsBetween(start, current) + 1 }, (_, i) => addMonths(start, i));
    // current is rebuilt every render; its year and month are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.year, current.month, firstWorkout]);

  const indexOf = (value: Month) => monthsBetween(months[0], value);
  const [visibleIndex, setVisibleIndex] = useState(() => indexOf(month));
  const visible = months[Math.min(Math.max(visibleIndex, 0), months.length - 1)];
  // Follows the month in view, also mid-swipe.
  const summary = useMemo(() => summarizeMonth(visible, data, firstWorkout), [visible, data, firstWorkout]);
  const streak = useMemo(() => currentStreak(data), [data]);

  // Keep the same month in view if the width changes later (rotation, split screen).
  const laidOutWidth = useRef<number | null>(null);
  useEffect(() => {
    if (width === null) return;
    if (laidOutWidth.current !== null && laidOutWidth.current !== width) {
      listRef.current?.scrollToOffset({ offset: indexOf(month) * width, animated: false });
    }
    laidOutWidth.current = width;
    // Only when the width changes; month changes scroll on their own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  function onLayout(event: LayoutChangeEvent) {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0 && (width === null || Math.abs(measured - width) > 0.01)) setWidth(measured);
  }

  // The title follows the scroll; the rest of the screen updates once the page has settled.
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!width) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    if (index !== visibleIndex) setVisibleIndex(index);
  }

  function onSettled(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!width) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    const settled = months[index];
    if (settled && monthsBetween(settled, month) !== 0) onMonthChange(settled);
  }

  function go(step: -1 | 1) {
    const index = visibleIndex + step;
    if (index < 0 || index >= months.length) return;
    setVisibleIndex(index);
    listRef.current?.scrollToIndex({ index, animated: true });
    onMonthChange(months[index]);
  }

  // A stable press handler, so the pages don't re-render when the parent does.
  const pressRef = useRef(onDayPress);
  useEffect(() => {
    pressRef.current = onDayPress;
  }, [onDayPress]);
  const handlePress = useCallback((key: string, status: DayStatus) => pressRef.current(key, status), []);

  return (
    <View style={styles.root}>
      <MonthSummary monthName={formatMonth(visible)} summary={summary} streak={streak} />
      <View style={styles.header}>
        <StepButton
          symbol="‹"
          accessibilityLabel={t('history.previousMonth')}
          disabled={visibleIndex <= 0}
          onPress={() => go(-1)}
        />
        <Text accessibilityRole="header" style={[typography.heading, styles.title, { color: colors.text }]}>
          {formatMonth(visible)}
        </Text>
        <StepButton
          symbol="›"
          accessibilityLabel={t('history.nextMonth')}
          disabled={visibleIndex >= months.length - 1}
          onPress={() => go(1)}
        />
      </View>

      <View style={styles.week} importantForAccessibility="no-hide-descendants">
        {labels.map((label, index) => (
          <Text key={index} style={[typography.label, styles.weekday, { color: colors.textMuted }]}>
            {label}
          </Text>
        ))}
      </View>

      <View
        onLayout={onLayout}
        onTouchStart={() => onTouchingChange?.(true)}
        onTouchEnd={() => onTouchingChange?.(false)}
        onTouchCancel={() => onTouchingChange?.(false)}
        style={styles.pages}>
        {width === null ? null : (
          <FlatList
            ref={listRef}
            data={months}
            horizontal
            // Snap to exactly one page width, one month per swipe (even on a hard fling).
            snapToInterval={width}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => `${item.year}-${item.month}`}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            initialScrollIndex={indexOf(month)}
            // The visible month plus one on each side is drawn ahead of time.
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
            onScroll={onScroll}
            scrollEventThrottle={32}
            onMomentumScrollEnd={onSettled}
            extraData={{ data, selectedDay, width }}
            renderItem={({ item }) => (
              <MonthPage
                month={item}
                width={width}
                firstDay={firstDay}
                data={data}
                firstWorkout={firstWorkout}
                selectedDay={selectedDay}
                onDayPress={handlePress}
              />
            )}
          />
        )}
      </View>

      <View style={styles.legend} importantForAccessibility="no-hide-descendants">
        <LegendItem label={t('history.legendWorkout')}>
          <View
            style={[styles.legendCircle, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          />
        </LegendItem>
        <LegendItem label={t('history.legendRest')}>
          <View style={[styles.legendCircle, { borderColor: colors.borderStrong }]} />
        </LegendItem>
        <LegendItem label={t('history.legendMissed')}>
          <View style={[styles.legendDash, { backgroundColor: colors.borderStrong }]} />
        </LegendItem>
      </View>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{t('history.tapHint')}</Text>
    </View>
  );
}

type MonthPageProps = {
  month: Month;
  width: number;
  firstDay: number;
  data: CalendarData;
  firstWorkout: string | null;
  selectedDay: string | null;
  onDayPress: (key: string, status: DayStatus) => void;
};

/** One month's grid. Memoized: a page only re-renders when its own inputs change. */
const MonthPage = memo(function MonthPage({
  month,
  width,
  firstDay,
  data,
  firstWorkout,
  selectedDay,
  onDayPress,
}: MonthPageProps) {
  const { t } = useTranslation();
  const weeks = useMemo(() => {
    const grid = monthGrid(month, firstDay);
    while (grid.length < WEEK_ROWS) grid.push(Array.from({ length: 7 }, () => null));
    return grid;
  }, [month, firstDay]);

  return (
    <View style={{ width }}>
      {weeks.map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map((key, column) => {
            if (!key) return <DayCell key={column} dayKey={null} />;
            const status = dayStatus(key, data, firstWorkout);
            const isToday = key === data.today;
            return (
              <DayCell
                key={column}
                dayKey={key}
                status={status}
                isToday={isToday}
                isFuture={key > data.today}
                selected={key === selectedDay}
                label={[
                  formatLongDate(parseDateKey(key)),
                  isToday ? t('history.a11yToday') : null,
                  status === 'workout'
                    ? t('history.a11yWorkouts', { count: data.workoutDays.get(key) ?? 0 })
                    : null,
                  status === 'rest' ? t('history.a11yRest') : null,
                  status === 'missed' ? t('history.a11yMissed') : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
                onPress={onDayPress}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
});

function LegendItem({ label, children }: { label: string; children: ReactNode }) {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.legendItem}>
      {children}
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

type DayCellProps =
  | { dayKey: null }
  | {
      dayKey: string;
      status: DayStatus;
      isToday: boolean;
      isFuture: boolean;
      selected: boolean;
      /** What a screen reader says for this day. */
      label: string;
      onPress: (key: string, status: DayStatus) => void;
    };

/** One day of the grid, or an empty slot before the 1st or after the last day (dayKey null). */
function DayCell(props: DayCellProps) {
  const { colors, typography } = useTheme();
  if (props.dayKey === null) return <View style={styles.cell} />;

  const { dayKey, status, isToday, isFuture, selected, label, onPress } = props;
  const day = Number(dayKey.slice(8));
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
        : colors.background;
  // The line under a day: the tapped day in text colour, a missed day as a faint dash.
  const barColor = selected ? colors.text : status === 'missed' ? colors.borderStrong : colors.background;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: isFuture }}
      disabled={isFuture}
      onPress={() => onPress(dayKey, status)}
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
          { backgroundColor: isWorkout ? colors.primary : colors.background, borderColor },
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
      <View style={[styles.bar, { backgroundColor: barColor }]} />
    </Pressable>
  );
}

const DAY_SIZE = 40;
const CELL_HEIGHT = 52;

const styles = StyleSheet.create({
  root: { gap: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, marginBottom: 8 },
  title: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 4 },
  // Fixed height so the space is reserved before the width is measured.
  pages: { height: WEEK_ROWS * CELL_HEIGHT },
  cell: { flex: 1, height: CELL_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 3 },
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
  bar: { width: 16, height: 2, borderRadius: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendCircle: { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  legendDash: { width: 12, height: 2, borderRadius: 1 },
});
