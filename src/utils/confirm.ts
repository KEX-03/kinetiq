import { Alert } from 'react-native';

/**
 * Shows a two-button alert and resolves true if the user picks the confirm button.
 * Tapping outside the alert (Android) counts as cancel.
 */
export function confirmAsync(
  title: string,
  message: string,
  labels: { confirm: string; cancel: string },
): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: labels.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: labels.confirm, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
