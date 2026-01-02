import 'react-native-url-polyfill/auto';
import { createClient, Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { networkManager } from './networkManager';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true, // Enable to allow OAuth and password reset to work
  },
});

/**
 * Ensures Supabase client has an active connection.
 * Useful after tab becomes visible or network reconnects.
 *
 * This uses a lightweight database query instead of getSession()
 * to avoid triggering SIGNED_IN auth events that cause component remounts.
 *
 * Enhanced with network manager to check connectivity first.
 */
export async function ensureConnection() {
  const startTime = Date.now();

  try {
    // First check if we're online via network manager
    if (!networkManager.isOnline()) {
      console.log('Device is offline - skipping connection check');
      return false;
    }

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

/**
 * Get session expiry time from session object
 */
export function getSessionExpiryTime(session: Session | null): Date | null {
  if (!session || !session.expires_at) {
    return null;
  }
  return new Date(session.expires_at * 1000);
}

/**
 * Check if session is expiring soon (within 5 minutes)
 */
export function isSessionExpiringSoon(session: Session | null): boolean {
  const expiryTime = getSessionExpiryTime(session);
  if (!expiryTime) {
    return false;
  }

  const timeUntilExpiry = expiryTime.getTime() - Date.now();
  const FIVE_MINUTES_MS = 5 * 60 * 1000;

  return timeUntilExpiry <= FIVE_MINUTES_MS && timeUntilExpiry > 0;
}

/**
 * Get time remaining until session expires (in milliseconds)
 */
export function getTimeUntilExpiry(session: Session | null): number | null {
  const expiryTime = getSessionExpiryTime(session);
  if (!expiryTime) {
    return null;
  }

  return expiryTime.getTime() - Date.now();
}
