import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** Pill toggle. Selected: primary fill. Unselected: hairline outline. */
export function Chip({ label, selected, onPress }: ChipProps) {
  const { colors, typography, radius, tapTarget } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { minHeight: tapTarget.min, borderRadius: radius.pill },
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
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
});
