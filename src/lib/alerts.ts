import { Platform, Alert } from 'react-native';

/**
 * Show a confirmation dialog that works across all platforms
 * @param title - Confirmation title
 * @param message - Confirmation message (optional)
 * @returns Promise that resolves to true if confirmed, false if cancelled
 */
export function showConfirm(title: string, message?: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(message || title));
  } else {
    return new Promise((resolve) => {
      Alert.alert(
        title,
        message,
        [
          { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
          { text: 'OK', onPress: () => resolve(true) }
        ],
        { cancelable: false }
      );
    });
  }
}

/**
 * Show an alert dialog that works across all platforms
 * @param title - Alert title
 * @param message - Alert message
 */
export function showAlert(title: string, message: string): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}
