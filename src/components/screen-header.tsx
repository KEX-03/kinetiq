import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type ScreenHeaderProps = {
  title: string;
  /** Small uppercase line above the title, e.g. today's date. */
  label?: string;
};

/** Large title at the top of a tab screen (tabs have no navigation header). */
export function ScreenHeader({ title, label }: ScreenHeaderProps) {
  const { colors, typography } = useTheme();

  return (
    <View style={styles.root}>
      {label ? <Text style={[typography.label, { color: colors.textMuted }]}>{label}</Text> : null}
      <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6 },
});
