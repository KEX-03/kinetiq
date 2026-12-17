import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/features/settings/settings-provider';
import { useTheme } from '@/theme/use-theme';
import { formatShortDate, parseDateKey } from '@/utils/time';
import { displayWeight } from '@/utils/units';

import { getLatestBodyWeight, type BodyWeightEntry } from './bodyweight-store';

/** Row that opens the body weight screen and shows the latest entry. */
export function BodyWeightLink() {
  const { t } = useTranslation();
  const { colors, typography, spacing, hairline } = useTheme();
  const { settings } = useSettings();
  const [latest, setLatest] = useState<BodyWeightEntry | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getLatestBodyWeight()
        .then((entry) => {
          if (active) setLatest(entry);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []),
  );

  const unitLabel = t(`units.${settings.weightUnit}`);
  const summary = latest
    ? t('bodyWeight.latest', {
        value: `${displayWeight(latest.weightKg, settings.weightUnit)} ${unitLabel}`,
        date: formatShortDate(parseDateKey(latest.date)),
      })
    : t('bodyWeight.empty');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/body-weight')}
      style={({ pressed }) => [
        styles.row,
        { marginHorizontal: spacing.screen, borderColor: colors.border, borderBottomWidth: hairline },
        pressed && styles.pressed,
      ]}>
      <View style={styles.text}>
        <Text style={[typography.statValue, { color: colors.text }]}>{t('bodyWeight.title')}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{summary}</Text>
      </View>
      <Text style={[typography.heading, { color: colors.textMuted }]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.6 },
  text: { flex: 1, gap: 2 },
});
