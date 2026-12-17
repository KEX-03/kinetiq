import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type CardProps = ViewProps & {
  title?: string;
  subtitle?: string;
  /**
   * plain (default): a section on the screen background, separated by whitespace.
   * filled: a `surface` module with rounded corners, for the one thing that matters most.
   */
  variant?: 'plain' | 'filled';
  children?: ReactNode;
};

/** A screen section with an optional heading. */
export function Card({ title, subtitle, variant = 'plain', children, style, ...rest }: CardProps) {
  const { colors, typography, spacing, radius } = useTheme();
  const filled = variant === 'filled';

  return (
    <View
      style={[
        { gap: spacing.group },
        filled && { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card },
        style,
      ]}
      {...rest}>
      {title || subtitle ? (
        <View style={styles.header}>
          {title ? <Text style={[typography.heading, { color: colors.text }]}>{title}</Text> : null}
          {subtitle ? <Text style={[typography.body, { color: colors.textMuted }]}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
});
