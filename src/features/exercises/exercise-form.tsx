import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { useTheme } from '@/theme/use-theme';

import {
  DuplicateExerciseError,
  EQUIPMENT,
  EXERCISE_NAME_MAX_LENGTH,
  MUSCLE_GROUPS,
  type Equipment,
  type ExerciseDetails,
  type MuscleGroup,
} from './exercise-store';

type ExerciseFormProps = {
  initial: { name: string; muscleGroup: MuscleGroup | null; equipment: Equipment | null };
  /** Changes the save button and the duplicate-name message. */
  mode: 'create' | 'edit' | 'variation';
  /**
   * Optional: a name to fill in when the user picks equipment. Used until they type a name of
   * their own, so picking "Cable" can turn "Dumbbell Lateral Raise" into "Lateral Raise (Cable)".
   */
  suggestName?: (equipment: Equipment) => string;
  /** Saves the details. Throw DuplicateExerciseError to show the duplicate-name message. */
  onSubmit: (details: ExerciseDetails) => Promise<void>;
};

const SAVE_LABEL_KEYS = {
  create: 'exercises.form.save',
  edit: 'exercises.form.saveChanges',
  variation: 'exercises.form.saveVariation',
} as const;

const DUPLICATE_KEYS = {
  create: 'exercises.form.duplicate',
  edit: 'exercises.form.duplicateRename',
  variation: 'exercises.form.duplicateVariation',
} as const;

/** Name, muscle group and equipment fields with validation, shared by the new and edit screens. */
export function ExerciseForm({ initial, mode, suggestName, onSubmit }: ExerciseFormProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();

  const [name, setName] = useState(initial.name);
  const [nameTyped, setNameTyped] = useState(false);
  const [muscleGroup, setMuscleGroup] = useState(initial.muscleGroup);
  const [equipment, setEquipment] = useState(initial.equipment);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return setError(t('exercises.form.nameRequired'));
    if (!muscleGroup) return setError(t('exercises.form.muscleRequired'));
    if (!equipment) return setError(t('exercises.form.equipmentRequired'));

    setSaving(true);
    setError(null);
    try {
      await onSubmit({ name, muscleGroup, equipment });
    } catch (e) {
      setError(
        e instanceof DuplicateExerciseError
          ? t(DUPLICATE_KEYS[mode], { name: e.existing.name })
          : t('exercises.form.saveError'),
      );
      setSaving(false);
    }
  }

  return (
    <>
      <Card>
        <TextField
          label={t('exercises.form.name')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setNameTyped(true);
          }}
          placeholder={t('exercises.form.namePlaceholder')}
          maxLength={EXERCISE_NAME_MAX_LENGTH}
          autoFocus={!initial.name}
          autoCapitalize="words"
          returnKeyType="done"
        />
      </Card>

      <Card title={t('exercises.form.muscleGroup')}>
        <View style={styles.chips}>
          {MUSCLE_GROUPS.map((muscle) => (
            <Chip
              key={muscle}
              label={t(`muscleGroups.${muscle}`)}
              selected={muscleGroup === muscle}
              onPress={() => setMuscleGroup(muscle)}
            />
          ))}
        </View>
      </Card>

      <Card title={t('exercises.form.equipment')}>
        <View style={styles.chips}>
          {EQUIPMENT.map((item) => (
            <Chip
              key={item}
              label={t(`equipment.${item}`)}
              selected={equipment === item}
              onPress={() => {
                setEquipment(item);
                if (suggestName && !nameTyped) setName(suggestName(item));
              }}
            />
          ))}
        </View>
      </Card>

      {error ? (
        <Text accessibilityRole="alert" style={[typography.body, styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}

      <Button
        title={t(SAVE_LABEL_KEYS[mode])}
        onPress={save}
        disabled={saving}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { textAlign: 'center' },
});
