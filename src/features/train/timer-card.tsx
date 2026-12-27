import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { SegmentedControl } from '@/components/segmented-control';
import { elapsedMs, useFreeTimer, type FreeTimerMode } from '@/features/timer/free-timer-provider';
import { useTheme } from '@/theme/use-theme';
import { formatDuration } from '@/utils/time';

/** Quick countdown lengths, in seconds. */
const PRESETS = [30, 60, 120, 180, 300];
const ADJUST_SECONDS = 15;
const TICK_MS = 250;

/**
 * Countdown and stopwatch on the Train tab, for timed holds and warm-ups without a workout.
 * The countdown beeps at zero, and notifies when the phone is locked.
 */
export function TimerCard() {
  const { t } = useTranslation();
  const { colors, typography, spacing, radius } = useTheme();
  const { timer, setMode, setCountdown, adjustCountdown, start, pause, reset } = useFreeTimer();
  const [now, setNow] = useState(() => Date.now());
  const running = timer.runningSince !== null;
  const isCountdown = timer.mode === 'countdown';

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, [running]);

  // While stopped, show the full countdown; `now` only moves while running.
  const elapsed =
    running || timer.pausedMs > 0 ? elapsedMs(timer, Math.max(now, timer.runningSince ?? 0)) : 0;
  const stopped = !running && elapsed === 0;
  const display = isCountdown
    ? formatDuration(Math.ceil(Math.max(0, timer.countdownMs - elapsed) / 1000))
    : formatDuration(Math.floor(elapsed / 1000));

  const modes: { value: FreeTimerMode; label: string }[] = [
    { value: 'countdown', label: t('timer.free.countdown') },
    { value: 'stopwatch', label: t('timer.free.stopwatch') },
  ];

  const primaryTitle = running
    ? t('timer.free.pause')
    : stopped
      ? t('timer.free.start')
      : t('timer.free.resume');
  const primaryAction = () => {
    if (running) {
      pause();
    } else {
      setNow(Date.now());
      start();
    }
  };

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card },
      ]}>
      <Text style={[typography.label, { color: colors.textMuted }]}>{t('timer.free.title')}</Text>

      {/* The mode can only change while the timer is stopped. */}
      <View pointerEvents={stopped ? 'auto' : 'none'} style={!stopped && styles.disabled}>
        <SegmentedControl options={modes} value={timer.mode} onChange={setMode} />
      </View>

      <Text
        accessibilityRole="timer"
        accessibilityLabel={t(isCountdown ? 'timer.free.remainingLabel' : 'timer.free.elapsedLabel', {
          time: display,
        })}
        style={[typography.displayXL, styles.display, { color: colors.text }]}>
        {display}
      </Text>

      {isCountdown && stopped ? (
        <View style={styles.presets}>
          {PRESETS.map((seconds) => (
            <Chip
              key={seconds}
              label={
                seconds < 60
                  ? t('timer.free.seconds', { seconds })
                  : t('timer.free.minutes', { minutes: seconds / 60 })
              }
              selected={timer.countdownMs === seconds * 1000}
              onPress={() => setCountdown(seconds * 1000)}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.controls}>
        {isCountdown ? (
          <Button
            title={t('timer.minus', { seconds: ADJUST_SECONDS })}
            accessibilityLabel={t('timer.minusLabel', { seconds: ADJUST_SECONDS })}
            variant="secondary"
            onPress={() => adjustCountdown(-ADJUST_SECONDS * 1000)}
            style={styles.adjust}
          />
        ) : null}
        <Button title={primaryTitle} onPress={primaryAction} style={styles.primary} />
        {isCountdown ? (
          <Button
            title={t('timer.plus', { seconds: ADJUST_SECONDS })}
            accessibilityLabel={t('timer.plusLabel', { seconds: ADJUST_SECONDS })}
            variant="secondary"
            onPress={() => adjustCountdown(ADJUST_SECONDS * 1000)}
            style={styles.adjust}
          />
        ) : null}
      </View>

      {stopped ? null : <Button title={t('timer.free.reset')} variant="ghost" onPress={reset} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  disabled: { opacity: 0.4 },
  display: { textAlign: 'center', fontVariant: ['tabular-nums'], paddingVertical: 4 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  controls: { flexDirection: 'row', gap: 8 },
  primary: { flex: 1 },
  adjust: { paddingHorizontal: 16 },
});
