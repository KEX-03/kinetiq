import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';
import { formatShortDate } from '@/utils/time';
import { displayWeight, type WeightUnit } from '@/utils/units';

import type { RecentRecord } from './train-store';

type Props = { records: RecentRecord[]; unit: WeightUnit; onOpen: (exerciseId: string) => void };

/** The latest personal records in a surface card, one per exercise; tap one to open that exercise. */
export function RecentRecords({ records, unit, onOpen }: Props) {
  const { t } = useTranslation();
  const { colors, typography, hairline, spacing, radius } = useTheme();
  const unitLabel = t(`units.${unit}`);

  function value(record: RecentRecord): string {
    if (record.kind === 'volume')
      return `${displayWeight(record.volumeKg, unit, 0).toLocaleString()} ${unitLabel}`;
    if (record.exercise.equipment === 'bodyweight' && record.weightKg === 0) {
      return t('workout.repsOnly', { count: record.reps });
    }
    return `${displayWeight(record.weightKg, unit)} ${unitLabel} × ${record.reps}`;
  }

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card },
      ]}>
      <Text style={[typography.label, styles.label, { color: colors.textMuted }]}>
        {t('train.recentRecords')}
      </Text>
      {records.length === 0 ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>{t('train.noRecords')}</Text>
      ) : (
        records.map((record, index) => (
          <Pressable
            key={record.exercise.id}
            accessibilityRole="button"
            onPress={() => onOpen(record.exercise.id)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && { borderTopWidth: hairline, borderColor: colors.border },
              pressed && styles.pressed,
            ]}>
            <View style={styles.left}>
              <Text numberOfLines={1} style={[typography.bodyStrong, { color: colors.text }]}>
                {record.exercise.name}
              </Text>
              <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
                {`${t(`pr.kinds.${record.kind}`)} · ${formatShortDate(record.startedAt)}`}
              </Text>
            </View>
            <Text style={[typography.statValue, styles.numbers, { color: colors.text }]}>
              {value(record)}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingBottom: 8 },
  label: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  pressed: { opacity: 0.6 },
  left: { flex: 1, gap: 2 },
  numbers: { fontVariant: ['tabular-nums'] },
});
