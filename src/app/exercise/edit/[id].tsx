import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ExerciseForm } from '@/features/exercises/exercise-form';
import { getExercise, updateCustomExercise, type Exercise } from '@/features/exercises/exercise-store';

/** Modal: rename or re-categorize a custom exercise. Its history stays attached. */
export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [exercise, setExercise] = useState<Exercise | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getExercise(id).then((found) => {
      if (active) setExercise(found);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (exercise === undefined) return <Screen>{null}</Screen>;

  // Built-ins are read-only; the detail screen only offers Edit for custom exercises.
  if (exercise === null || !exercise.isCustom) {
    return (
      <Screen>
        <Card title={t('exercise.notFound')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ExerciseForm
        mode="edit"
        initial={exercise}
        onSubmit={async (details) => {
          await updateCustomExercise(exercise.id, details);
          router.back();
        }}
      />
    </Screen>
  );
}
