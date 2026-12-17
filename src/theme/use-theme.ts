import { useColorScheme } from 'react-native';

import { useOptionalSettings } from '@/features/settings/settings-provider';

import { colors, hairline, radius, spacing, tapTarget, typography, type ColorScheme, type ThemeColors } from './tokens';

export type Theme = {
  scheme: ColorScheme;
  colors: ThemeColors;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  hairline: number;
  tapTarget: typeof tapTarget;
};

const themes: Record<ColorScheme, Theme> = {
  light: { scheme: 'light', colors: colors.light, typography, spacing, radius, hairline, tapTarget },
  dark: { scheme: 'dark', colors: colors.dark, typography, spacing, radius, hairline, tapTarget },
};

/**
 * The current theme. The Settings choice wins when it is Light or Dark; System follows the
 * phone via useColorScheme(). Works before settings load (falls back to the phone's setting).
 */
export function useTheme(): Theme {
  const system = useColorScheme();
  const preference = useOptionalSettings()?.settings.theme ?? 'system';
  const scheme: ColorScheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  return themes[scheme];
}
