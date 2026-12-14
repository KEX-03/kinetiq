import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ExerciseForm } from '@/features/exercises/exercise-form';
import {
  createVariation,
  EXERCISE_NAME_MAX_LENGTH,
  getExercise,
  variationBaseName,
  type Equipment,
  type Exercise,
} from '@/features/exercises/exercise-store';
import { addVariationToWorkout } from '@/features/workouts/workout-store';

/**
 * Modal: a new exercise based on an existing one, pre-filled with its details. The variation gets
 * its own history. Opened with a workoutId (from an active workout), it also goes into that workout.
 */
export default function NewVariationScreen() {
  const { id, workoutId } = useLocalSearchParams<{ id: string; workoutId?: string }>();
  const { t } = useTranslation();
  const [original, setOriginal] = useState<Exercise | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getExercise(id).then((found) => {
      if (active) setOriginal(found);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (original === undefined) return <Screen>{null}</Screen>;

  if (original === null) {
    return (
      <Screen>
        <Card title={t('exercise.notFound')} />
      </Screen>
    );
  }

  const from = original;

  function suggestName(equipment: Equipment): string {
    if (equipment === from.equipment || equipment === 'other') return from.name;
    const base = variationBaseName(from.name, t(`equipment.${from.equipment}`));
    return t('exercises.form.suggestedName', { name: base, equipment: t(`equipment.${equipment}`) }).slice(
      0,
      EXERCISE_NAME_MAX_LENGTH,
    );
  }

  return (
    <Screen>
      <Card subtitle={t('exercises.form.variationHint', { name: from.name })} />
      <ExerciseForm
        mode="variation"
        initial={from}
        suggestName={suggestName}
        onSubmit={async (details) => {
          const variation = await createVariation(from.id, details);
          if (!workoutId) {
            router.back();
            return;
          }
          try {
            await addVariationToWorkout(workoutId, from.id, variation.id);
          } catch (error) {
            // The variation is saved; only adding it to the workout failed.
            Alert.alert(t('workout.saveError'), String(error));
          }
          router.dismissTo({ pathname: '/workout/[id]', params: { id: workoutId } });
        }}
      />
    </Screen>
  );
}
