import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { useTheme } from '@/theme/use-theme';

import type { MonthSummary as Summary } from './calendar';

type Props = {
  /** Month name, e.g. "December 2026". */
  monthName: string;
  summary: Summary;
  /** Current streak in days; hidden when 0. */
  streak: number;
};

/**
 * Top of the History calendar: workouts in the month shown as a big number, the streak on the
 * right, and rest and missed days below (DESIGN.md "challenge card" layout).
 */
export function MonthSummary({ monthName, summary, streak }: Props) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();

  return (
    <Card variant="filled">
      <View style={styles.row}>
        <View
          accessible
          accessibilityLabel={t('history.summaryA11y', { count: summary.workouts, month: monthName })}
          style={styles.main}>
          <Text style={[typography.label, { color: colors.textMuted }]}>{monthName}</Text>
          <View style={styles.hero}>
            <Text style={[typography.displayXL, styles.numbers, { color: colors.text }]}>{summary.workouts}</Text>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              {t('history.summaryWorkouts', { count: summary.workouts })}
            </Text>
          </View>
        </View>
        {streak > 0 ? (
          <View accessible accessibilityLabel={t('history.streakA11y', { count: streak })} style={styles.streak}>
            <Text style={[typography.label, { color: colors.textMuted }]}>{t('history.streakLabel')}</Text>
            <Text style={[typography.subheading, styles.numbers, { color: colors.text }]}>
              {t('history.streakDays', { count: streak })}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {[
          t('history.summaryRest', { count: summary.restDays }),
          t('history.summaryMissed', { count: summary.missedDays }),
        ].join(' · ')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  main: { flexShrink: 1, gap: 8 },
  hero: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  streak: { alignItems: 'flex-end', gap: 4 },
  numbers: { fontVariant: ['tabular-nums'] },
});
