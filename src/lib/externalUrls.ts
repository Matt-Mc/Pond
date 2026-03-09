import { Linking, Platform } from 'react-native';

export async function openExternalUrl(url: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');

    if (opened) {
      opened.opener = null;
    }

    return;
  }

  await Linking.openURL(url);
}
