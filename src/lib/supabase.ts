import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Ensures Supabase client has an active connection.
 * Useful after tab becomes visible or network reconnects.
 *
 * This uses a lightweight database query instead of getSession()
 * to avoid triggering SIGNED_IN auth events that cause component remounts.
 */
export async function ensureConnection() {
  const startTime = Date.now();

  try {
    console.log('Checking connection...');

    // Use a simple database query to test connection
    // This won't trigger auth state changes like getSession() does
    const { error } = await supabase
      .from('profiles')
      .select('id')
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Connection check failed:', error.message);

      // Only if connection truly failed (network error), try to refresh session
      if (error.message?.includes('Failed to fetch') || error.code === 'PGRST301') {
        console.log('Connection lost, attempting to refresh session...');
        // This might trigger SIGNED_IN, but only when absolutely necessary
        await supabase.auth.getSession();
      }

      return false;
    }

    const duration = Date.now() - startTime;
    console.log(`Connection verified (${duration}ms)`);
    return true;
  } catch (error: any) {
    const duration = Date.now() - startTime;
    console.error(`Connection check failed after ${duration}ms:`, error.message);
    return false;
  }
}
