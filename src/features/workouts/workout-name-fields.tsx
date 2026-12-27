import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, type TextInput } from 'react-native';

import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { useTheme } from '@/theme/use-theme';

import { WORKOUT_NAME_MAX, WORKOUT_NOTE_MAX } from './workout-store';

type Props = {
  name: string;
  note: string;
  onChangeName: (name: string) => void;
  onChangeNote: (note: string) => void;
  /** Called with the final values when a field loses focus or a suggestion is picked: save here. */
  onDone?: (name: string, note: string) => void;
  /** Names used before, most recent first. */
  suggestions: string[];
};

/**
 * A workout's name and optional note, with recently used names as tappable suggestions.
 * Controlled: it never saves anything itself.
 */
export function WorkoutNameFields({ name, note, onChangeName, onChangeNote, onDone, suggestions }: Props) {
  const { t } = useTranslation();
  const { typography, radius } = useTheme();
  const [nameFocused, setNameFocused] = useState(false);
  const noteRef = useRef<ComponentRef<typeof TextInput>>(null);
  const shown = suggestions.filter((suggestion) => suggestion !== name.trim());
  const showSuggestions = shown.length > 0 && (nameFocused || name.trim() === '');

  function pick(suggestion: string) {
    onChangeName(suggestion);
    onDone?.(suggestion, note);
  }

  return (
    <View style={styles.root}>
      <TextField
        value={name}
        onChangeText={onChangeName}
        placeholder={t('workout.namePlaceholder')}
        accessibilityLabel={t('workout.namePlaceholder')}
        maxLength={WORKOUT_NAME_MAX}
        autoCapitalize="sentences"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => noteRef.current?.focus()}
        onFocus={() => setNameFocused(true)}
        onBlur={() => {
          setNameFocused(false);
          onDone?.(name, note);
        }}
      />
      {showSuggestions ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          accessibilityLabel={t('workout.nameSuggestions')}
          contentContainerStyle={styles.chips}>
          {shown.map((suggestion) => (
            <Chip key={suggestion} label={suggestion} selected={false} onPress={() => pick(suggestion)} />
          ))}
        </ScrollView>
      ) : null}
      <TextField
        ref={noteRef}
        value={note}
        onChangeText={onChangeNote}
        placeholder={t('workout.notePlaceholder')}
        accessibilityLabel={t('workout.notePlaceholder')}
        maxLength={WORKOUT_NOTE_MAX}
        multiline
        numberOfLines={3}
        onBlur={() => onDone?.(name, note)}
        style={[typography.body, styles.note, { borderRadius: radius.card }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  chips: { gap: 8 },
  // Multi-line: a rounded box instead of a pill, text from the top.
  note: { paddingVertical: 12, textAlignVertical: 'top', maxHeight: 120 },
});
