import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { networkManager, NetworkStatus } from './networkManager';
import { tokenRefreshManager } from './tokenRefreshManager';
import { useToast } from './ToastContext';
import { withTimeout, isSessionTimeoutError } from './sessionTimeout';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  sessionRefreshedAt: number | null;
  networkStatus: NetworkStatus;
  lastSignOutWasTimeout: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<any>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  clearTimeoutFlag: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionRefreshedAt, setSessionRefreshedAt] = useState<number | null>(null);
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(networkManager.getStatus());
  const [lastSignOutWasTimeout, setLastSignOutWasTimeout] = useState(false);
  const processingAuthChange = useRef(false);
  const previousSessionRef = useRef<Session | null>(null);
  const toast = useToast();
  const offlineToastShownRef = useRef(false);

  // Check if user has appropriate AAL level
  // Returns: true = authenticate, false = requires 2FA
  // Throws: error if unable to verify (timeout, network error, etc.)
  const checkAALLevel = async (timeoutMs: number = 2000): Promise<boolean> => {
    try {
      console.log(`AAL check starting with ${timeoutMs}ms timeout`);

      // Wrap AAL check with configurable timeout
      const { data: aalData, error } = await withTimeout(
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        timeoutMs,
        'AAL level check timed out'
      );

      if (error) {
        // Check if this is a timeout error - critical security issue
        if (isSessionTimeoutError(error)) {
          console.error('AAL check timed out - cannot verify authentication level');
          throw new Error('Unable to verify authentication level. Please try again.');
        }

        // Other errors - log and throw
        console.error('AAL check API error:', (error as Error).message);
        throw new Error('Authentication verification failed. Please try again.');
      }

      // If user needs aal2 but is only at aal1, don't authenticate yet
      if (aalData.currentLevel === 'aal1' && aalData.nextLevel === 'aal2') {
        console.log('User requires 2FA verification (AAL1 → AAL2)');
        return false;
      }

      // User either doesn't have 2FA or has already verified it
      console.log(`AAL check passed: ${aalData.currentLevel} (authenticating user)`);
      return true;
    } catch (error) {
      // Re-throw timeout and API errors
      if (error instanceof Error && error.message.includes('verify authentication')) {
        throw error;
      }

      // Unexpected errors
      console.error('AAL check unexpected exception:', error);
      throw new Error('Authentication verification failed. Please try again.');
    }
  };

  useEffect(() => {
    // Set up network status monitoring
    const unsubscribeNetwork = networkManager.onStatusChange((status) => {
      console.log('Network status changed in AuthContext:', status);
      setNetworkStatus(status);

      // Show toast when going offline or coming back online
      if (!status.isConnected || status.isInternetReachable === false) {
        if (!offlineToastShownRef.current) {
          toast.showInfo("You're offline. Changes will sync when reconnected.");
          offlineToastShownRef.current = true;
        }
      } else if (offlineToastShownRef.current) {
        toast.showSuccess("You're back online!");
        offlineToastShownRef.current = false;
      }
    });

    // Set up token refresh failure callback
    const unsubscribeRefresh = tokenRefreshManager.onRefreshResult((success, error) => {
      if (!success) {
        const isTimeout = error && isSessionTimeoutError(error);

        if (isTimeout) {
          console.error('Session check timed out - signing out silently');
          // Set flag for timeout-based sign out (no toast shown per user preference)
          setLastSignOutWasTimeout(true);
        } else {
          console.error('Token refresh failed after all retries:', (error as any)?.message);
          toast.showError(
            'Your session has expired. Please sign in again.',
            8000
          );
        }

        // Sign out the user
        signOut().catch(console.error);
      }
    });

    // Get initial session and check AAL
    const initializeSession = async () => {
      try {
        console.log('AuthContext - Getting initial session');

        // Wrap initial session check with 2-second timeout
        const { data: { session }, error } = await withTimeout(
          supabase.auth.getSession(),
          2000,
          'Initial session check timed out'
        );

        if (error) {
          console.error('Error getting initial session:', error);
          setSession(null);
          setUser(null);
          previousSessionRef.current = null;
          setLoading(false);
          return;
        }

        if (session) {
          console.log('AuthContext - Session found, checking AAL');

          try {
            // Use 10-second timeout for initial session check (cold start can be slow)
            const shouldAuthenticate = await checkAALLevel(10000);
            setSession(session);
            setUser(shouldAuthenticate ? session.user : null);
            previousSessionRef.current = session;

            // Start monitoring session expiry
            if (shouldAuthenticate) {
              tokenRefreshManager.startMonitoring(session);
            }
          } catch (aalError: any) {
            console.error('AAL check failed during initialization:', aalError.message);

            // On timeout during init, proceed with session but log warning
            // This prevents users from being kicked out due to slow initial checks
            if (isSessionTimeoutError(aalError)) {
              console.warn('AAL check timed out during initialization - allowing session to proceed');
              setSession(session);
              setUser(session.user); // Allow user through despite timeout
              previousSessionRef.current = session;
              // Still start monitoring in case we need to refresh later
              tokenRefreshManager.startMonitoring(session);
            } else {
              // For actual auth errors (not timeouts), sign out
              toast.showError(aalError.message || 'Unable to verify authentication. Please sign in again.');
              setSession(null);
              setUser(null);
              previousSessionRef.current = null;
              supabase.auth.signOut().catch(console.error);
            }
          }
        } else {
          console.log('AuthContext - No session found');
          setSession(null);
          setUser(null);
          previousSessionRef.current = null;
        }
        setLoading(false);
      } catch (error) {
        console.error('Error initializing session:', error);
        setSession(null);
        setUser(null);
        previousSessionRef.current = null;
        setLoading(false);
      }
    };

    initializeSession();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      // For critical events, always process them
      const criticalEvents = ['SIGNED_IN', 'SIGNED_OUT', 'TOKEN_REFRESHED', 'MFA_CHALLENGE_VERIFIED'];

      if (processingAuthChange.current && !criticalEvents.includes(event)) {
        console.log('Skipping non-critical auth event due to concurrent processing:', event);
        return;
      }

      try {
        processingAuthChange.current = true;
        console.log('Processing auth event:', event, 'Session:', !!session);

        // Note: Token refresh failures are handled automatically by Supabase's autoRefreshToken
        // If refresh fails, the session will become null and user will be signed out
        // Network-related failures are handled by networkManager's retry logic in operations

        if (session) {
          let shouldAuthenticate = false;

          // Skip SIGNED_IN events if we already have a user with the same ID
          // This prevents unnecessary re-renders when getSession() is called
          if (event === 'SIGNED_IN' && previousSessionRef.current?.user?.id === session.user.id) {
            console.log('Skipping SIGNED_IN event for already signed-in user');

            // CRITICAL FIX: Restore user state if it's null
            if (!user) {
              console.log('User state was null - restoring user state from session');
              setUser(session.user);
            }

            setLoading(false);
            return;
          }

          // For token refresh, check if user actually changed
          if (event === 'TOKEN_REFRESHED' && previousSessionRef.current?.user?.id === session.user.id) {
            console.log('Token refreshed for same user - updating session');
            // Same user, just update session and timestamp
            setSession(session);
            setSessionRefreshedAt(Date.now());
            previousSessionRef.current = session;

            // CRITICAL FIX: If user state is null, populate it even for same user
            if (!user) {
              console.log('User state was null - restoring user state from session');
              setUser(session.user);
            }

            setLoading(false);
            return; // Don't update user state
          }

          // If MFA was just verified, trust the event and authenticate immediately
          if (event === 'MFA_CHALLENGE_VERIFIED') {
            shouldAuthenticate = true;
          } else if (event === 'SIGNED_IN') {
            // Always authenticate on sign in unless 2FA is required
            // Use 5-second timeout for SIGNED_IN (cold start scenarios)
            try {
              shouldAuthenticate = await checkAALLevel(5000);
            } catch (aalError: any) {
              // AAL check failed - sign out and show error
              console.error('AAL check failed during SIGNED_IN:', aalError.message);
              toast.showError(aalError.message || 'Unable to verify authentication. Please try again.');

              // Clear state and sign out
              setSession(null);
              setUser(null);
              previousSessionRef.current = null;
              setLoading(false);

              // Sign out to clean up server-side session
              supabase.auth.signOut().catch(console.error);
              return;
            }
          } else {
            // For other events, check AAL level with default timeout
            try {
              shouldAuthenticate = await checkAALLevel();
            } catch (aalError: any) {
              // AAL check failed for non-SIGNED_IN event
              console.error(`AAL check failed during ${event}:`, aalError.message);
              // For non-SIGNED_IN events, just don't authenticate
              shouldAuthenticate = false;
            }
          }

          const newUser = shouldAuthenticate ? session.user : null;

          // Always update user state for MFA_CHALLENGE_VERIFIED
          // because we're transitioning from null (AAL1) to authenticated (AAL2)
          if (event === 'MFA_CHALLENGE_VERIFIED') {
            console.log('MFA verified - updating user state:', newUser?.id);
            setUser(newUser);
            // Start monitoring session
            if (shouldAuthenticate) {
              tokenRefreshManager.startMonitoring(session);
            }
          }
          // Only update user if it's different for other events
          else if (previousSessionRef.current?.user?.id !== newUser?.id || !user) {
            console.log('User changed or state was null - updating user state:', newUser?.id);
            setUser(newUser);
            // Start monitoring session for new user
            if (shouldAuthenticate && event === 'SIGNED_IN') {
              tokenRefreshManager.startMonitoring(session);
            }
          } else {
            console.log('Same user - skipping user state update');
          }

          setSession(session);
          previousSessionRef.current = session;

          // Update refresh timestamp when token is refreshed
          if (event === 'TOKEN_REFRESHED') {
            setSessionRefreshedAt(Date.now());
            // Update session monitoring with new expiry time
            tokenRefreshManager.startMonitoring(session);
          }
        } else {
          setSession(null);
          setUser(null);
          previousSessionRef.current = null;
          setSessionRefreshedAt(null);
          // Stop monitoring when signed out
          tokenRefreshManager.stopMonitoring();
        }
        setLoading(false);
      } catch (error) {
        console.error('Error handling auth state change:', error);
        setLoading(false);
      } finally {
        // Add a small delay before releasing the lock for SIGNED_IN events
        if (event === 'SIGNED_IN') {
          setTimeout(() => {
            processingAuthChange.current = false;
          }, 100);
        } else {
          processingAuthChange.current = false;
        }
      }
    });

    return () => {
      subscription.unsubscribe();
      unsubscribeNetwork();
      unsubscribeRefresh();
      tokenRefreshManager.stopMonitoring();
    };
  }, [toast]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
        },
      },
    });
    if (error) throw error;
    return data; // Return user data for invite code tracking
  };

  const signOut = async () => {
    // Stop monitoring session
    tokenRefreshManager.stopMonitoring();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const clearTimeoutFlag = () => {
    setLastSignOutWasTimeout(false);
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, sessionRefreshedAt, networkStatus, lastSignOutWasTimeout, signIn, signInWithGoogle, signUp, signOut, resetPassword, updatePassword, clearTimeoutFlag }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
