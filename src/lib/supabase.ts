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
 * Ensures Supabase client has an active connection and session.
 * Useful after tab becomes visible or network reconnects.
 * @param timeout - Maximum time to wait for connection check in ms (default: 5000)
 */
export async function ensureConnection(timeout: number = 5000) {
  const startTime = Date.now();

  try {
    console.log('Checking Supabase connection...');

    // Wrap in a timeout promise
    const connectionCheck = async () => {
      // First, refresh the session to ensure we have a valid token
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        console.error('Session check error:', sessionError);
        return false;
      }

      if (!session) {
        console.log('No active session');
        return false;
      }

      // Test the connection with a lightweight query
      const { error: testError } = await supabase
        .from('profiles')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (testError) {
        console.error('Connection test failed:', testError);

        // If we get a network error, try to refresh the session again
        if (testError.message?.includes('Failed to fetch') || testError.message?.includes('fetch')) {
          console.log('Network error detected, attempting session refresh...');
          await supabase.auth.refreshSession();
        }

        return false;
      }

      const duration = Date.now() - startTime;
      console.log(`Supabase connection verified (${duration}ms)`);
      return true;
    };

    // Race between connection check and timeout
    const timeoutPromise = new Promise<boolean>((resolve) =>
      setTimeout(() => {
        console.warn(`Connection check timed out after ${timeout}ms`);
        resolve(false);
      }, timeout)
    );

    const result = await Promise.race([connectionCheck(), timeoutPromise]);
    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`Connection check failed after ${duration}ms:`, error);
    return false;
  }
}
