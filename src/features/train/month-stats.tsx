import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';
import { displayWeight, type WeightUnit } from '@/utils/units';

import type { PeriodTotals } from './train-stats';

type Props = { monthName: string; totals: PeriodTotals; unit: WeightUnit };

/** This month in four numbers, value over label, for inside the week card. */
export function MonthStats({ monthName, totals, unit }: Props) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const hours = Math.floor(totals.minutes / 60);
  const minutes = totals.minutes % 60;
  const stats = [
    { label: t('train.statWorkouts'), value: String(totals.workouts) },
    { label: t('train.statSets'), value: totals.sets.toLocaleString() },
    {
      label: t('train.statVolume'),
      value: `${displayWeight(totals.volumeKg, unit, 0).toLocaleString()} ${t(`units.${unit}`)}`,
    },
    {
      label: t('train.statTime'),
      value: hours > 0 ? t('train.hoursMinutes', { hours, minutes }) : t('train.minutes', { minutes }),
    },
  ];

  return (
    <View style={styles.root}>
      <Text style={[typography.label, { color: colors.textMuted }]}>{monthName}</Text>
      <View style={styles.row}>
        {stats.map((stat) => (
          <View
            key={stat.label}
            accessible
            accessibilityLabel={`${stat.label}: ${stat.value}`}
            style={styles.stat}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[typography.statValue, styles.numbers, { color: colors.text }]}>
              {stat.value}
            </Text>
            <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, gap: 2 },
  numbers: { fontVariant: ['tabular-nums'] },
});
