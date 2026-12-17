import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Option<T extends string> = { value: T; label: string };

type SegmentedControlProps<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Equal-width pills. Active: primary fill. Inactive: hairline outline. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors, typography, radius, tapTarget } = useTheme();

  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              { minHeight: tapTarget.button, borderRadius: radius.pill },
              selected
                ? { backgroundColor: colors.primary, borderColor: colors.primary }
                : { borderColor: colors.border },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                typography.bodyStrong,
                { color: selected ? colors.onPrimary : colors.text },
                !selected && { fontFamily: fonts.medium },
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  segment: { flex: 1, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
