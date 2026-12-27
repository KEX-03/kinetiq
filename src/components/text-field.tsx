import type { ComponentRef, Ref } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme/use-theme';

type TextFieldProps = TextInputProps & {
  label?: string;
  /** Style for the wrapper around the label and input (e.g. flex: 1 in a row). */
  containerStyle?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({ label, style, containerStyle, ...rest }: TextFieldProps) {
  const { colors, typography, radius, tapTarget } = useTheme();

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={[typography.label, { color: colors.textMuted }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[
          typography.statValue,
          styles.input,
          {
            minHeight: tapTarget.button,
            borderRadius: radius.pill,
            color: colors.text,
            backgroundColor: colors.surface,
          },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  // lineHeight would push single-line text off-centre on Android; the field's height sets it.
  input: { paddingHorizontal: 20, paddingVertical: 0, lineHeight: undefined },
});
