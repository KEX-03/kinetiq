import type { TextStyle } from 'react-native';

/**
 * Design tokens for the "Studio" design system (see DESIGN.md). Components use these, never
 * hex values. Monochrome first; `accent` is only for progress fills, notification dots and
 * live indicators.
 */

export type ColorScheme = 'light' | 'dark';

const lightColors = {
  background: '#FFFFFF',
  surface: '#F5F5F7',
  /** Not in DESIGN.md: `surface` you can see through, laid over a blur for the frosted tab bar. */
  surfaceTranslucent: 'rgba(245, 245, 247, 0.95)',
  placeholder: '#EDEDF0',
  text: '#0A0A0A',
  textSecondary: '#3A3A3C',
  textMuted: '#6E6E73',
  border: '#E5E5EA',
  borderStrong: '#D1D1D6',
  primary: '#0A0A0A',
  onPrimary: '#FFFFFF',
  accent: '#E5482B',
  onAccent: '#FFFFFF',
  /** Not in DESIGN.md: destructive actions and error messages (text only, never fills). */
  danger: '#D70015',
};

export type ThemeColors = typeof lightColors;

const darkColors: ThemeColors = {
  background: '#000000',
  surface: '#1C1C1E',
  surfaceTranslucent: 'rgba(28, 28, 30, 0.95)',
  placeholder: '#1C1C1E',
  text: '#F5F5F7',
  textSecondary: '#D1D1D6',
  textMuted: '#98989F',
  border: '#2C2C2E',
  borderStrong: '#3A3A3C',
  primary: '#F5F5F7',
  onPrimary: '#000000',
  accent: '#E5482B',
  onAccent: '#FFFFFF',
  danger: '#FF6961',
};

export const colors: Record<ColorScheme, ThemeColors> = { light: lightColors, dark: darkColors };

/**
 * Font family names as registered by useFonts() in the root layout. Each weight is its own
 * family, so text styles set fontFamily and never fontWeight (Android ignores or fakes it).
 */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  displayBold: 'InterTight_700Bold',
  displayHeavy: 'InterTight_800ExtraBold',
} as const;

type TextToken = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing' | 'textTransform'>;

export const typography = {
  /** Hero stat, e.g. "14". */
  displayXL: { fontFamily: fonts.displayHeavy, fontSize: 56, lineHeight: 52, letterSpacing: -2.2 },
  /** PR value, e.g. "100 kg". */
  displayL: { fontFamily: fonts.displayHeavy, fontSize: 48, lineHeight: 48, letterSpacing: -1.9 },
  /** Screen title. */
  title: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 40, letterSpacing: -1.4 },
  heading: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 28, letterSpacing: -0.5 },
  subheading: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 26, letterSpacing: 0 },
  statValue: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  /** Names and buttons. */
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  captionStrong: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  /** Section labels; always uppercase. */
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
  tab: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0 },
} satisfies Record<string, TextToken>;

export const spacing = {
  /** Screen side padding. */
  screen: 20,
  /** Between major sections. */
  section: 28,
  /** Inside a post or card. */
  group: 16,
  tight: 12,
  small: 8,
  /** Card (filled module) padding. */
  card: 20,
} as const;

export const radius = {
  card: 20,
  media: 16,
  pill: 999,
} as const;

/** Hairline width. DESIGN.md asks for 1px lines. */
export const hairline = 1;

/** Minimum tap target (DESIGN.md: every tap target at least 44×44; primary buttons 48 tall). */
export const tapTarget = { min: 44, button: 48 } as const;
