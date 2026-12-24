import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/features/settings/settings-provider';
import { useTheme } from '@/theme/use-theme';
import { formatShortDate, parseDateKey } from '@/utils/time';
import { displayWeight } from '@/utils/units';

import { getLatestBodyWeight, type BodyWeightEntry } from './bodyweight-store';

/**
 * Filled module that opens the body weight screen and shows the latest weigh-in as a big number.
 * Set apart from the exercise list below it on purpose: it's a stat, not an exercise.
 */
export function BodyWeightLink() {
  const { t } = useTranslation();
  const { colors, typography, spacing, radius } = useTheme();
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

  return (
    <View style={{ paddingHorizontal: spacing.screen }}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('bodyWeight.openHint')}
        onPress={() => router.push('/body-weight')}
        style={({ pressed }) => [
          styles.module,
          { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card },
          pressed && styles.pressed,
        ]}>
        <View style={styles.text}>
          <Text style={[typography.label, { color: colors.textMuted }]}>{t('bodyWeight.title')}</Text>
          {latest ? (
            <>
              <View style={styles.valueRow}>
                <Text style={[typography.displayL, styles.numbers, { color: colors.text }]}>
                  {displayWeight(latest.weightKg, settings.weightUnit)}
                </Text>
                <Text style={[typography.heading, { color: colors.textMuted }]}>{unitLabel}</Text>
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {t('bodyWeight.lastLogged', { date: formatShortDate(parseDateKey(latest.date)) })}
              </Text>
            </>
          ) : (
            <>
              <Text style={[typography.heading, { color: colors.text }]}>{t('bodyWeight.logFirst')}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('bodyWeight.empty')}</Text>
            </>
          )}
        </View>
        <Text style={[typography.heading, { color: colors.textMuted }]}>›</Text>
      </Pressable>
      <Text style={[typography.label, styles.sectionLabel, { color: colors.textMuted }]}>
        {t('progress.exercisesLabel')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  module: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.6 },
  text: { flex: 1, gap: 4 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  numbers: { fontVariant: ['tabular-nums'] },
  sectionLabel: { marginTop: 28, marginBottom: 4 },
});
