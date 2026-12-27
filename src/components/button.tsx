import { Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  /** primary: filled. secondary: outlined. destructive: outlined with danger text. ghost: text only. */
  variant?: 'primary' | 'secondary' | 'destructive' | 'ghost';
};

/** Pill button, 48 tall. */
export function Button({ title, variant = 'primary', style, disabled, ...rest }: ButtonProps) {
  const { colors, typography, radius, tapTarget } = useTheme();
  const filled = variant === 'primary';
  const labelColor = filled ? colors.onPrimary : variant === 'destructive' ? colors.danger : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.base,
        { minHeight: tapTarget.button, borderRadius: radius.pill },
        filled
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { borderColor: variant === 'ghost' ? 'transparent' : colors.borderStrong },
        (state.pressed || disabled) && styles.dimmed,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      <Text style={[typography.bodyStrong, { color: labelColor }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.5 },
});
