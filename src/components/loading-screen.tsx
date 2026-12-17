import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type LoadingScreenProps = {
  message?: string;
  /** Shown instead of the spinner when something went wrong. */
  error?: string;
};

export function LoadingScreen({ message, error }: LoadingScreenProps) {
  const { colors, typography, spacing } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background, padding: spacing.screen }]}>
      {error ? null : <ActivityIndicator size="large" color={colors.text} />}
      {message ? (
        <Text style={[typography.statValue, styles.center, { color: colors.text }]}>{message}</Text>
      ) : null}
      {error ? (
        <Text selectable style={[typography.body, styles.center, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  center: { textAlign: 'center' },
});
