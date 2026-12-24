import { DateTimePicker, type DateTimePickerEvent } from '@expo/ui/community/datetime-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { NumberInput } from '@/components/number-input';
import { useTheme } from '@/theme/use-theme';
import { formatClockTime, formatDate, localDateKey, parseDateKey } from '@/utils/time';

import {
  draftStartedAt,
  setDraftDate,
  setDraftDuration,
  setDraftTime,
  type Draft,
} from './draft-store';

type Picker = 'date' | 'time' | null;

function daysAgoKey(now: number, days: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  return localDateKey(date);
}

/** Date, start time and optional duration of the past workout. */
export function WhenCard({ draft }: { draft: Draft }) {
  const { t } = useTranslation();
  const { colors, typography, radius, scheme } = useTheme();
  const [picker, setPicker] = useState<Picker>(null);
  // "Now" for the Today/Yesterday chips and the future check. Refreshed when the screen is shown
  // and on every date or time change, so it rolls over at midnight. Save checks again anyway.
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));

  const today = daysAgoKey(now, 0);
  const yesterday = daysAgoKey(now, 1);
  const isOtherDate = draft.date !== today && draft.date !== yesterday;
  const startedAt = draftStartedAt(draft);
  const inFuture = startedAt > now;

  function pickDate(date: string) {
    setNow(Date.now());
    setDraftDate(date);
  }

  function openPicker(which: 'date' | 'time') {
    setNow(Date.now()); // so the date picker's last selectable day is the real today
    setPicker(which);
  }

  function onPicked(event: DateTimePickerEvent, date?: Date) {
    const which = picker;
    setPicker(null);
    if (event.type !== 'set' || !date) return;
    setNow(Date.now());
    if (which === 'date') setDraftDate(localDateKey(date));
    if (which === 'time') setDraftTime(date.getHours(), date.getMinutes());
  }

  return (
    <Card title={t('pastWorkout.when')}>
      <View style={styles.group}>
        <Text style={[typography.label, { color: colors.textMuted }]}>{t('pastWorkout.date')}</Text>
        <View style={styles.chips}>
          <Chip label={t('pastWorkout.today')} selected={draft.date === today} onPress={() => pickDate(today)} />
          <Chip
            label={t('pastWorkout.yesterday')}
            selected={draft.date === yesterday}
            onPress={() => pickDate(yesterday)}
          />
          <Chip
            label={isOtherDate ? formatDate(parseDateKey(draft.date)) : t('pastWorkout.otherDate')}
            selected={isOtherDate}
            onPress={() => openPicker('date')}
          />
        </View>
      </View>

      <View style={styles.group}>
        <Text style={[typography.label, { color: colors.textMuted }]}>{t('pastWorkout.startTime')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('pastWorkout.changeStartTime', { time: formatClockTime(startedAt) })}
          onPress={() => openPicker('time')}
          style={({ pressed }) => [
            styles.timeField,
            { backgroundColor: colors.surface, borderRadius: radius.media },
            pressed && styles.pressed,
          ]}>
          <Text style={[typography.heading, styles.numbers, { color: colors.text }]}>
            {formatClockTime(startedAt)}
          </Text>
        </Pressable>
        {inFuture ? (
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.danger }]}>
            {t('pastWorkout.errors.future')}
          </Text>
        ) : null}
      </View>

      <NumberInput
        value={draft.durationText}
        onChangeText={setDraftDuration}
        step={5}
        placeholder="—"
        label={t('pastWorkout.duration')}
        decreaseLabel={t('pastWorkout.decreaseDuration')}
        increaseLabel={t('pastWorkout.increaseDuration')}
      />

      {picker ? (
        <DateTimePicker
          presentation="dialog"
          mode={picker}
          value={new Date(startedAt)}
          maximumDate={picker === 'date' ? new Date(now) : undefined}
          accentColor={colors.text}
          themeVariant={scheme}
          positiveButton={{ label: t('common.ok') }}
          negativeButton={{ label: t('common.cancel') }}
          onChange={onPicked}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeField: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  numbers: { fontVariant: ['tabular-nums'] },
});
