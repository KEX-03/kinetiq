import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';
import { ExerciseForm } from '@/features/exercises/exercise-form';
import { createCustomExercise, MUSCLE_GROUPS, type MuscleGroup } from '@/features/exercises/exercise-store';

function isMuscleGroup(value: unknown): value is MuscleGroup {
  return MUSCLE_GROUPS.includes(value as MuscleGroup);
}

/** Form for a user-created exercise (is_custom = 1). Opened as a modal. */
export default function NewExerciseScreen() {
  const params = useLocalSearchParams<{ name?: string; muscleGroup?: string }>();

  return (
    <Screen>
      <ExerciseForm
        mode="create"
        initial={{
          name: params.name ?? '',
          muscleGroup: isMuscleGroup(params.muscleGroup) ? params.muscleGroup : null,
          equipment: null,
        }}
        onSubmit={async (details) => {
          await createCustomExercise(details);
          router.back();
        }}
      />
    </Screen>
  );
}
