import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
// Keep the SDK's existing project-specific key for previously signed-in devices.
const storageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    storageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export async function signOutDeletedAccount(userId: string) {
  // The server already removed every session. Forget this identity locally even if offline.
  const stored = await AsyncStorage.getItem(storageKey);
  if (stored && JSON.parse(stored).user?.id !== userId) return;
  await AsyncStorage.removeItem(storageKey);
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}
