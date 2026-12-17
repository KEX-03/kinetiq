import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { RestTimerBar } from '@/features/timer/rest-timer-bar';

import { useTheme } from '@/theme/use-theme';

/**
 * iOS insets scroll content automatically (contentInsetAdjustmentBehavior). Android needs an
 * explicit top inset; SafeAreaView only pads where the view actually overlaps the status bar,
 * so screens with a header get no extra space.
 */
export const ANDROID_TOP_EDGES: Edge[] = Platform.OS === 'android' ? ['top'] : [];

/** Scrollable screen body with the app background and standard padding. */
export function Screen({ children }: { children: ReactNode }) {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView edges={ANDROID_TOP_EDGES} style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={[styles.content, { padding: spacing.screen, gap: spacing.section }]}>
        {children}
      </ScrollView>
      <RestTimerBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 40 },
});
