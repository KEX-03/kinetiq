import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { InterTight_700Bold, InterTight_800ExtraBold } from '@expo-google-fonts/inter-tight';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { LoadingScreen } from '@/components/loading-screen';
import { migrate } from '@/db/migrate';
import { SettingsProvider } from '@/features/settings/settings-provider';
import { applyTheme, loadSettings, type Settings } from '@/features/settings/settings-store';
import { FreeTimerProvider } from '@/features/timer/free-timer-provider';
import { RestTimerProvider } from '@/features/timer/rest-timer-provider';
import { ActiveWorkoutProvider } from '@/features/workouts/active-workout-provider';
import { getActiveWorkout, type ActiveWorkout } from '@/features/workouts/workout-store';
import '@/i18n';
import { fonts } from '@/theme/tokens';
import { useTheme, type Theme } from '@/theme/use-theme';

type Startup =
  | { status: 'loading' }
  | { status: 'ready'; settings: Settings; activeWorkout: ActiveWorkout | null }
  | { status: 'error'; message: string };

export default function RootLayout() {
  const { t } = useTranslation();
  const [startup, setStartup] = useState<Startup>({ status: 'loading' });
  // Bundled with the app, so this takes milliseconds. If a font fails, text falls back to the
  // system font rather than blocking the app.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    InterTight_700Bold,
    InterTight_800ExtraBold,
  });

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        await migrate();
        const settings = await loadSettings();
        const activeWorkout = await getActiveWorkout();
        applyTheme(settings.theme);
        if (!cancelled) setStartup({ status: 'ready', settings, activeWorkout });
      } catch (error) {
        if (!cancelled) setStartup({ status: 'error', message: String(error) });
      }
    }

    start();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!fontsLoaded && !fontError) return null;
  if (startup.status === 'loading') {
    return <LoadingScreen message={t('startup.loading')} />;
  }
  if (startup.status === 'error') {
    return <LoadingScreen message={t('startup.error')} error={startup.message} />;
  }

  return (
    // Tracks the keyboard so scroll views can keep the focused field above it (Screen).
    <KeyboardProvider>
      <SettingsProvider initialSettings={startup.settings}>
        <ActiveWorkoutProvider initialActiveWorkout={startup.activeWorkout}>
          <RestTimerProvider>
            <FreeTimerProvider>
              <AppNavigator />
            </FreeTimerProvider>
          </RestTimerProvider>
        </ActiveWorkoutProvider>
      </SettingsProvider>
    </KeyboardProvider>
  );
}

function AppNavigator() {
  const { t } = useTranslation();
  const theme = useTheme();
  const navigationTheme = useNavigationTheme(theme);

  return (
    <ThemeProvider value={navigationTheme}>
      <Stack
        screenOptions={{
          headerShadowVisible: false, // DESIGN.md: no shadows
          headerTitleStyle: { fontFamily: fonts.semibold },
          contentStyle: { backgroundColor: theme.colors.background },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="workout/[id]" options={{ title: t('workout.title') }} />
        <Stack.Screen
          name="workout/add-exercise"
          // The picker draws its own title; a native header would overlap its fixed search bar.
          options={{ title: t('workout.addExercise'), presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen name="past-workout/new" options={{ title: t('pastWorkout.title') }} />
        <Stack.Screen
          name="past-workout/add-exercise"
          // The picker draws its own title; a native header would overlap its fixed search bar.
          options={{ title: t('workout.addExercise'), presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="past-workout/copy-from"
          options={{ title: t('pastWorkout.copyFrom'), presentation: 'modal' }}
        />
        <Stack.Screen
          name="workout/finish/[id]"
          options={{ title: t('workout.finish'), presentation: 'modal' }}
        />
        <Stack.Screen
          name="workout/edit-time/[id]"
          options={{ title: t('pastWorkout.editTime'), presentation: 'modal' }}
        />
        <Stack.Screen name="exercise/[id]" options={{ title: t('exercise.title') }} />
        <Stack.Screen name="body-weight" options={{ title: t('bodyWeight.title') }} />
        <Stack.Screen
          name="exercise/new"
          options={{ title: t('exercises.form.title'), presentation: 'modal' }}
        />
        <Stack.Screen
          name="exercise/edit/[id]"
          options={{ title: t('exercises.form.editTitle'), presentation: 'modal' }}
        />
        <Stack.Screen
          name="exercise/variation/[id]"
          options={{ title: t('exercises.form.variationTitle'), presentation: 'modal' }}
        />
      </Stack>
    </ThemeProvider>
  );
}

/** React Navigation theme (headers, tab and screen backgrounds) built from the design tokens. */
function useNavigationTheme(theme: Theme) {
  return useMemo(() => {
    const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.text,
        background: theme.colors.background,
        card: theme.colors.background,
        text: theme.colors.text,
        border: theme.colors.border,
        notification: theme.colors.accent,
      },
      // Each weight is its own font family; a fontWeight here would make Android fake or drop it.
      fonts: {
        regular: { fontFamily: fonts.regular, fontWeight: 'normal' as const },
        medium: { fontFamily: fonts.medium, fontWeight: 'normal' as const },
        bold: { fontFamily: fonts.semibold, fontWeight: 'normal' as const },
        heavy: { fontFamily: fonts.displayBold, fontWeight: 'normal' as const },
      },
    };
  }, [theme]);
}
