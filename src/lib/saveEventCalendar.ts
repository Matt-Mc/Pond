import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

export async function saveEventCalendar(contents: string, id: string) {
  if (!await Sharing.isAvailableAsync() || !FileSystem.cacheDirectory) throw new Error('Calendar sharing is unavailable on this device.');
  const path = `${FileSystem.cacheDirectory}pond-event-${id}.ics`;
  await FileSystem.writeAsStringAsync(path, contents);
  try { await Sharing.shareAsync(path, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: 'Add event to calendar' }); }
  finally { await FileSystem.deleteAsync(path, { idempotent: true }); }
}
