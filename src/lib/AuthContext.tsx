import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { networkManager, NetworkStatus } from './networkManager';
import { tokenRefreshManager } from './tokenRefreshManager';
import { useToast } from './ToastContext';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  sessionRefreshedAt: number | null;
  networkStatus: NetworkStatus;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionRefreshedAt, setSessionRefreshedAt] = useState<number | null>(null);
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(networkManager.getStatus());
  const processingAuthChange = useRef(false);
  const previousSessionRef = useRef<Session | null>(null);
  const toast = useToast();
  const offlineToastShownRef = useRef(false);

  // Check if user has appropriate AAL level
  const checkAALLevel = async (): Promise<boolean> => {
    try {
      const { data: aalData, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (error) {
        return true; // Default to allowing if check fails
      }

      // If user needs aal2 but is only at aal1, don't authenticate yet
      if (aalData.currentLevel === 'aal1' && aalData.nextLevel === 'aal2') {
        return false;
      }

      // User either doesn't have 2FA or has already verified it
      return true;
    } catch (error) {
      return true; // Default to allowing if check fails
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

    // Set up session expiry warning callback
    tokenRefreshManager.setExpiryWarningCallback((minutesRemaining) => {
      toast.showWarning(
        `Your session will expire in ${minutesRemaining} minute${minutesRemaining !== 1 ? 's' : ''}. Please save your work.`,
        10000 // Show for 10 seconds
      );
    });

    // Set up token refresh failure callback
    const unsubscribeRefresh = tokenRefreshManager.onRefreshResult((success, error) => {
      if (!success) {
        console.error('Token refresh failed after all retries:', error?.message);
        toast.showError(
          'Your session has expired. Please sign in again.',
          8000
        );
        // Sign out the user
        signOut().catch(console.error);
      }
    });

    // Get initial session and check AAL
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        const shouldAuthenticate = await checkAALLevel();
        setSession(session);
        setUser(shouldAuthenticate ? session.user : null);
        previousSessionRef.current = session;

        // Start monitoring session expiry
        if (shouldAuthenticate) {
          tokenRefreshManager.startMonitoring(session);
        }
      } else {
        setSession(null);
        setUser(null);
        previousSessionRef.current = null;
      }
      setLoading(false);
    }).catch((error) => {
      console.error('Error getting session:', error);
      setLoading(false);
    });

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
            return;
          }

          // For token refresh, check if user actually changed
          if (event === 'TOKEN_REFRESHED' && previousSessionRef.current?.user?.id === session.user.id) {
            console.log('Token refreshed for same user - updating session only');
            // Same user, just update session and timestamp
            setSession(session);
            setSessionRefreshedAt(Date.now());
            previousSessionRef.current = session;
            setLoading(false);
            return; // Don't update user state
          }

          // If MFA was just verified, trust the event and authenticate immediately
          if (event === 'MFA_CHALLENGE_VERIFIED') {
            shouldAuthenticate = true;
          } else if (event === 'SIGNED_IN') {
            // Always authenticate on sign in unless 2FA is required
            shouldAuthenticate = await checkAALLevel();
          } else {
            // For other events, check AAL level
            shouldAuthenticate = await checkAALLevel();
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
          else if (previousSessionRef.current?.user?.id !== newUser?.id) {
            console.log('User changed - updating user state:', newUser?.id);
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
            tokenRefreshManager.resetWarningState();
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

  const signUp = async (email: string, password: string, displayName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
        },
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    // Stop monitoring session
    tokenRefreshManager.stopMonitoring();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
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
    <AuthContext.Provider value={{ user, session, loading, sessionRefreshedAt, networkStatus, signIn, signUp, signOut, resetPassword, updatePassword }}>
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
