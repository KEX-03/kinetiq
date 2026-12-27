import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarHeight } from '@/components/tab-bar-space';
import { useTheme } from '@/theme/use-theme';
import { formatDuration } from '@/utils/time';

import { useRestTimer } from './rest-timer-provider';

const ADJUST_SECONDS = 15;
const TICK_MS = 250;

/** Compact countdown pinned to the bottom of every screen while resting. */
export function RestTimerBar() {
  const { t } = useTranslation();
  const { colors, typography, spacing, hairline } = useTheme();
  const { timer, adjustRest, skipRest } = useRestTimer();
  // On a tab screen, sit just above the floating tab bar instead of under it.
  const tabBarHeight = useTabBarHeight();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer) return;
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, [timer]);

  if (!timer) return null;

  const remainingMs = Math.max(0, timer.endsAt - now);
  const progress = timer.durationMs > 0 ? Math.min(1, 1 - remainingMs / timer.durationMs) : 1;
  const remaining = formatDuration(Math.ceil(remainingMs / 1000));

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{
        backgroundColor: colors.background,
        borderTopWidth: hairline,
        borderTopColor: colors.border,
        marginBottom: tabBarHeight,
      }}>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { backgroundColor: colors.accent, width: `${progress * 100}%` }]} />
      </View>
      <View style={[styles.row, { paddingHorizontal: spacing.screen }]}>
        <View
          style={styles.time}
          accessible
          accessibilityLabel={t('timer.remainingLabel', { time: remaining })}>
          <Text style={[typography.label, { color: colors.textMuted }]}>{t('timer.rest')}</Text>
          <Text style={[typography.title, styles.countdown, { color: colors.text }]}>{remaining}</Text>
        </View>
        <BarButton
          title={t('timer.minus', { seconds: ADJUST_SECONDS })}
          accessibilityLabel={t('timer.minusLabel', { seconds: ADJUST_SECONDS })}
          onPress={() => adjustRest(-ADJUST_SECONDS)}
        />
        <BarButton
          title={t('timer.plus', { seconds: ADJUST_SECONDS })}
          accessibilityLabel={t('timer.plusLabel', { seconds: ADJUST_SECONDS })}
          onPress={() => adjustRest(ADJUST_SECONDS)}
        />
        <BarButton title={t('timer.skip')} onPress={skipRest} emphasized />
      </View>
    </SafeAreaView>
  );
}

type BarButtonProps = {
  title: string;
  accessibilityLabel?: string;
  onPress: () => void;
  emphasized?: boolean;
};

function BarButton({ title, accessibilityLabel, onPress, emphasized }: BarButtonProps) {
  const { colors, typography, radius, tapTarget } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { height: tapTarget.button, borderRadius: radius.pill },
        emphasized
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { borderColor: colors.borderStrong },
        pressed && styles.pressed,
      ]}>
      <Text style={[typography.bodyStrong, { color: emphasized ? colors.onPrimary : colors.text }]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { height: 4 },
  fill: { height: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  time: { flex: 1, gap: 2 },
  countdown: { fontVariant: ['tabular-nums'] },
  button: {
    minWidth: 56,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
});
