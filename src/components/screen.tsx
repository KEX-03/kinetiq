import type { ReactNode } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTabBarHeight } from '@/components/tab-bar-space';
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
  const tabBarHeight = useTabBarHeight();

  return (
    <SafeAreaView edges={ANDROID_TOP_EDGES} style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Scrolls the focused field above the keyboard, on Android too (the app draws edge to edge). */}
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_GAP}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{
          padding: spacing.screen,
          gap: spacing.section,
          paddingBottom: BOTTOM_SPACE + tabBarHeight,
        }}>
        {children}
      </KeyboardAwareScrollView>
      <RestTimerBar />
    </SafeAreaView>
  );
}

/** Room below the last item, plus the floating tab bar on tab screens. */
const BOTTOM_SPACE = 40;
/** Space kept between the focused field and the top of the keyboard. */
const KEYBOARD_GAP = 24;

const styles = StyleSheet.create({
  root: { flex: 1 },
});
