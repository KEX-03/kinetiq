import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';
import { parseDecimal } from '@/utils/units';

import { StepButton } from './stepper';

type NumberInputProps = {
  /** Text in the field. Kept as a string so partial input like "62." isn't lost. */
  value: string;
  onChangeText: (text: string) => void;
  /** Amount the −/+ buttons change the value by. */
  step: number;
  min?: number;
  /** Shown under the field, e.g. "kg" or "Reps". Also used for accessibility. */
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  allowDecimals?: boolean;
  /** Shown when empty. Defaults to "0". */
  placeholder?: string;
};

/** Large numeric field with −/+ buttons, sized for use mid-workout. */
export function NumberInput({
  value,
  onChangeText,
  step,
  min = 0,
  label,
  decreaseLabel,
  increaseLabel,
  allowDecimals = false,
  placeholder = '0',
}: NumberInputProps) {
  const { colors, typography, radius } = useTheme();

  function bump(direction: 1 | -1) {
    const current = parseDecimal(value) ?? 0;
    const next = Math.max(min, current + direction * step);
    onChangeText(String(Number(next.toFixed(2))));
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <StepButton symbol="−" accessibilityLabel={decreaseLabel} disabled={false} onPress={() => bump(-1)} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType={allowDecimals ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          style={[
            typography.heading,
            styles.input,
            { color: colors.text, backgroundColor: colors.surface, borderRadius: radius.media },
          ]}
        />
        <StepButton symbol="+" accessibilityLabel={increaseLabel} disabled={false} onPress={() => bump(1)} />
      </View>
      <Text style={[typography.label, styles.label, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    minWidth: 56,
    height: 56,
    paddingVertical: 0,
    lineHeight: undefined,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  label: { textAlign: 'center' },
});
