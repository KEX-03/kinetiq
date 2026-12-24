import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ANDROID_TOP_EDGES } from '@/components/screen';
import { ExercisePicker } from '@/features/exercises/exercise-picker';
import { addDraftExercise } from '@/features/past-workout/draft-store';

/** Modal: pick an exercise to add to the past workout being entered. */
export default function AddPastExerciseScreen() {
  const { t } = useTranslation();

  return (
    <ExercisePicker
      title={t('workout.addExercise')}
      topEdges={ANDROID_TOP_EDGES}
      onSelect={(exercise) => {
        addDraftExercise(exercise);
        router.back();
      }}
      onCreate={({ name, muscleGroup }) =>
        router.push({ pathname: '/exercise/new', params: { name, muscleGroup: muscleGroup ?? '' } })
      }
    />
  );
}
