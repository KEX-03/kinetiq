import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BodyWeightLink } from '@/features/bodyweight/body-weight-link';
import { ExercisePicker } from '@/features/exercises/exercise-picker';

/** Progress hub: body weight, plus every exercise's progress and PRs. */
export default function ProgressScreen() {
  const { t } = useTranslation();

  return (
    <ExercisePicker
      title={t('progress.title')}
      listHeader={<BodyWeightLink />}
      onSelect={(exercise) => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
      onCreate={({ name, muscleGroup }) =>
        router.push({ pathname: '/exercise/new', params: { name, muscleGroup: muscleGroup ?? '' } })
      }
    />
  );
}
