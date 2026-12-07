import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { useThemeColors } from '@/components/theme';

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
  /** 'edit' changes the save button and the duplicate-name message. */
  mode: 'create' | 'edit';
  /** Saves the details. Throw DuplicateExerciseError to show the duplicate-name message. */
  onSubmit: (details: ExerciseDetails) => Promise<void>;
};

/** Name, muscle group and equipment fields with validation, shared by the new and edit screens. */
export function ExerciseForm({ initial, mode, onSubmit }: ExerciseFormProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();

  const [name, setName] = useState(initial.name);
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
          ? t(mode === 'edit' ? 'exercises.form.duplicateRename' : 'exercises.form.duplicate', {
              name: e.existing.name,
            })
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
          onChangeText={setName}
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
              onPress={() => setEquipment(item)}
            />
          ))}
        </View>
      </Card>

      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}

      <Button
        title={mode === 'edit' ? t('exercises.form.saveChanges') : t('exercises.form.save')}
        onPress={save}
        disabled={saving}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontSize: 15, textAlign: 'center' },
});
