import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { NumberInput } from '@/components/number-input';
import { Screen } from '@/components/screen';
import { StepButton } from '@/components/stepper';
import { TrendChart } from '@/components/trend-chart';
import {
  deleteBodyWeight,
  listBodyWeights,
  MAX_BODY_WEIGHT_KG,
  MIN_BODY_WEIGHT_KG,
  movingAverage,
  saveBodyWeight,
  type BodyWeightEntry,
} from '@/features/bodyweight/bodyweight-store';
import { useSettings } from '@/features/settings/settings-provider';
import { useTheme } from '@/theme/use-theme';
import { formatDate, formatShortDate, localDateKey, parseDateKey } from '@/utils/time';
import { displayWeight, fromKg, parseDecimal, toKg } from '@/utils/units';

const CHART_ENTRIES = 90;
const RECENT_ENTRIES = 14;

export default function BodyWeightScreen() {
  const { t } = useTranslation();
  const { colors, typography, hairline } = useTheme();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const unitLabel = t(`units.${unit}`);

  const today = localDateKey();
  const [entries, setEntries] = useState<BodyWeightEntry[] | null>(null);
  /** Day being logged; defaults to today, can go back to fill in a missed day. */
  const [date, setDate] = useState(today);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const list = await listBodyWeights();
    setEntries(list);
    return list;
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload()
        .then((list) => {
          // Pre-fill with today's entry, or the most recent one.
          const latest = list.at(-1);
          if (latest) setText(String(displayWeight(latest.weightKg, unit)));
        })
        .catch((e: unknown) => Alert.alert(t('bodyWeight.loadError'), String(e)));
    }, [reload, unit, t]),
  );

  const selectedEntry = entries?.find((entry) => entry.date === date);
  const isToday = date === today;

  function shiftDay(days: number) {
    const shifted = new Date(parseDateKey(date));
    shifted.setDate(shifted.getDate() + days);
    const next = localDateKey(shifted);
    if (next > today) return;
    setDate(next);
    setError(null);
    // Show that day's weight if logged, otherwise keep the current value as a starting point.
    const existing = entries?.find((entry) => entry.date === next);
    if (existing) setText(String(displayWeight(existing.weightKg, unit)));
  }

  async function save() {
    const value = parseDecimal(text);
    const kg = value === null ? null : toKg(value, unit);
    if (kg === null || kg < MIN_BODY_WEIGHT_KG || kg > MAX_BODY_WEIGHT_KG) {
      setError(
        t('bodyWeight.invalid', {
          min: Math.round(fromKg(MIN_BODY_WEIGHT_KG, unit)),
          max: Math.round(fromKg(MAX_BODY_WEIGHT_KG, unit)),
          unit: unitLabel,
        }),
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveBodyWeight(date, kg);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      await reload();
    } catch (e) {
      Alert.alert(t('bodyWeight.saveError'), String(e));
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(entry: BodyWeightEntry) {
    Alert.alert(
      t('bodyWeight.deleteTitle'),
      `${formatDate(parseDateKey(entry.date))} · ${displayWeight(entry.weightKg, unit)} ${unitLabel}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            await deleteBodyWeight(entry.id);
            await reload();
          },
        },
      ],
    );
  }

  const chartEntries = (entries ?? []).slice(-CHART_ENTRIES);
  const average = movingAverage(entries ?? []).slice(-CHART_ENTRIES);
  const recent = (entries ?? []).slice(-RECENT_ENTRIES).reverse();

  return (
    <Screen>
      <Card variant="filled">
        <View style={styles.dayRow}>
          <StepButton
            symbol="‹"
            accessibilityLabel={t('bodyWeight.previousDay')}
            disabled={false}
            onPress={() => shiftDay(-1)}
          />
          <View style={styles.dayText}>
            <Text style={[typography.heading, styles.center, { color: colors.text }]}>
              {isToday ? t('bodyWeight.today') : formatDate(parseDateKey(date))}
            </Text>
            <Text style={[typography.caption, styles.center, { color: colors.textMuted }]}>
              {selectedEntry
                ? t('bodyWeight.logged', {
                    value: `${displayWeight(selectedEntry.weightKg, unit)} ${unitLabel}`,
                  })
                : t('bodyWeight.notLogged')}
            </Text>
          </View>
          <StepButton
            symbol="›"
            accessibilityLabel={t('bodyWeight.nextDay')}
            disabled={isToday}
            onPress={() => shiftDay(1)}
          />
        </View>
        <NumberInput
          value={text}
          onChangeText={setText}
          step={unit === 'kg' ? 0.1 : 0.2}
          allowDecimals
          label={unitLabel}
          decreaseLabel={t('bodyWeight.decrease')}
          increaseLabel={t('bodyWeight.increase')}
        />
        {error ? (
          <Text accessibilityRole="alert" style={[typography.body, styles.center, { color: colors.danger }]}>
            {error}
          </Text>
        ) : null}
        <Button
          title={selectedEntry ? t('bodyWeight.update') : t('bodyWeight.save')}
          onPress={save}
          disabled={saving}
        />
      </Card>

      <Card title={t('bodyWeight.trend')}>
        {chartEntries.length >= 2 ? (
          <>
            <TrendChart
              values={chartEntries.map((entry) => displayWeight(entry.weightKg, unit))}
              secondaryValues={average.map((value) => displayWeight(value, unit))}
              primaryColor={colors.textMuted}
              secondaryColor={colors.text}
              startLabel={formatShortDate(parseDateKey(chartEntries[0].date))}
              endLabel={formatShortDate(parseDateKey(chartEntries.at(-1)!.date))}
            />
            <View style={styles.legend}>
              <LegendItem color={colors.textMuted} label={t('bodyWeight.daily')} thin />
              <LegendItem color={colors.text} label={t('bodyWeight.average')} />
            </View>
          </>
        ) : (
          <Text style={[typography.body, { color: colors.textMuted }]}>{t('bodyWeight.needTwo')}</Text>
        )}
      </Card>

      {recent.length > 0 ? (
        <Card title={t('bodyWeight.recent')} subtitle={t('bodyWeight.tapToDelete')}>
          <View>
            {recent.map((entry, index) => (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityHint={t('bodyWeight.tapToDelete')}
                onPress={() => confirmDelete(entry)}
                style={({ pressed }) => [
                  styles.entryRow,
                  index > 0 && { borderTopColor: colors.border, borderTopWidth: hairline },
                  pressed && styles.pressed,
                ]}>
                <Text style={[typography.body, { color: colors.text }]}>
                  {formatDate(parseDateKey(entry.date))}
                </Text>
                <Text style={[typography.statValue, styles.numbers, { color: colors.text }]}>
                  {displayWeight(entry.weightKg, unit)} {unitLabel}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

function LegendItem({ color, label, thin }: { color: string; label: string; thin?: boolean }) {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendLine, { backgroundColor: color, height: thin ? 2 : 4 }]} />
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dayText: { flex: 1, alignItems: 'center', gap: 2 },
  legend: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendLine: { width: 20, borderRadius: 2 },
  entryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
  },
  pressed: { opacity: 0.6 },
  numbers: { fontVariant: ['tabular-nums'] },
});
