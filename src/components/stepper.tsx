import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type StepperProps = {
  /** Already formatted for display, e.g. "1:30" or "62.5". */
  label: string;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementLabel: string;
  incrementLabel: string;
  canDecrement?: boolean;
  canIncrement?: boolean;
};

export function Stepper({
  label,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  canDecrement = true,
  canIncrement = true,
}: StepperProps) {
  const { colors, typography } = useTheme();

  return (
    <View style={styles.row}>
      <StepButton
        symbol="−"
        accessibilityLabel={decrementLabel}
        disabled={!canDecrement}
        onPress={onDecrement}
      />
      <Text
        style={[typography.displayL, styles.value, { color: colors.text }]}
        accessibilityLiveRegion="polite">
        {label}
      </Text>
      <StepButton
        symbol="+"
        accessibilityLabel={incrementLabel}
        disabled={!canIncrement}
        onPress={onIncrement}
      />
    </View>
  );
}

type StepButtonProps = {
  symbol: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
};

/** Round outlined − / + button, 56 across. */
export function StepButton({ symbol, accessibilityLabel, disabled, onPress }: StepButtonProps) {
  const { colors, typography, radius } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: colors.borderStrong, borderRadius: radius.pill },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Text style={[typography.heading, { color: colors.text }]}>{symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  value: { flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] },
  button: {
    width: 56,
    height: 56,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.35 },
});
