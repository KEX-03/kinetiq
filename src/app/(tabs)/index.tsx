import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { TimerCard } from '@/features/train/timer-card';
import { useActiveWorkout } from '@/features/workouts/active-workout-provider';
import { formatClockTime, formatLongDate } from '@/utils/time';

/** Reopen an unfinished workout once per app launch, not every time Train is shown. */
let checkedForResume = false;

function openWorkout(id: string) {
  router.push({ pathname: '/workout/[id]', params: { id } });
}

/**
 * The Train tab: start or resume a workout or log a past one, and a timer that works without a
 * workout. (A training schedule will add today's planned session.)
 */
export default function TrainScreen() {
  const { t } = useTranslation();
  const { activeWorkout, startWorkout } = useActiveWorkout();
  const [starting, setStarting] = useState(false);
  // Refreshed when the tab is shown, so the date in the header rolls over after midnight.
  const [now, setNow] = useState(() => Date.now());

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
    }, []),
  );

  useEffect(() => {
    if (checkedForResume) return;
    checkedForResume = true;
    if (activeWorkout) openWorkout(activeWorkout.id);
  }, [activeWorkout]);

  async function start() {
    setStarting(true);
    try {
      const workout = await startWorkout();
      openWorkout(workout.id);
    } catch (error) {
      Alert.alert(t('workout.saveError'), String(error));
    } finally {
      setStarting(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader label={formatLongDate(now)} title={t('today.title')} />

      {activeWorkout ? (
        <Card
          variant="filled"
          title={t('today.inProgress')}
          subtitle={t('workout.startedAt', { time: formatClockTime(activeWorkout.startedAt) })}>
          <View style={styles.actions}>
            <Button title={t('today.resumeWorkout')} onPress={() => openWorkout(activeWorkout.id)} />
            <Button
              title={t('pastWorkout.logPast')}
              variant="ghost"
              onPress={() => router.push('/past-workout/new')}
            />
          </View>
        </Card>
      ) : (
        <Card variant="filled" title={t('today.subtitle')}>
          <View style={styles.actions}>
            <Button title={t('today.startWorkout')} onPress={start} disabled={starting} />
            <Button
              title={t('pastWorkout.logPast')}
              variant="ghost"
              onPress={() => router.push('/past-workout/new')}
            />
          </View>
        </Card>
      )}

      {/* Works without a workout: planks, a warm-up on the bike. */}
      <TimerCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The text button sits close under the main one: they are one choice.
  actions: { gap: 4 },
});
