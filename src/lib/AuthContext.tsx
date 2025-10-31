import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { clearFeedCache } from './feedCache';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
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
  const processingAuthChange = useRef(false);
  const previousSessionRef = useRef<Session | null>(null);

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
    // Get initial session and check AAL
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        const shouldAuthenticate = await checkAALLevel();
        setSession(session);
        setUser(shouldAuthenticate ? session.user : null);
        previousSessionRef.current = session;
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
      // Prevent concurrent processing of auth changes
      if (processingAuthChange.current) {
        return;
      }

      try {
        processingAuthChange.current = true;

        // Check if session has actually changed (compare access tokens)
        const previousToken = previousSessionRef.current?.access_token;
        const currentToken = session?.access_token;

        // If tokens are the same and it's just a token refresh event, skip update
        if (previousToken === currentToken && event === 'TOKEN_REFRESHED') {
          return;
        }

        if (session) {
          let shouldAuthenticate = false;

          // If MFA was just verified, trust the event and authenticate immediately
          if (event === 'MFA_CHALLENGE_VERIFIED') {
            shouldAuthenticate = true;
          } else {
            // For other events, check AAL level
            shouldAuthenticate = await checkAALLevel();
          }

          setSession(session);
          setUser(shouldAuthenticate ? session.user : null);
          previousSessionRef.current = session;
        } else {
          setSession(null);
          setUser(null);
          previousSessionRef.current = null;
        }
        setLoading(false);
      } catch (error) {
        console.error('Error handling auth state change:', error);
        setLoading(false);
      } finally {
        processingAuthChange.current = false;
      }
    });

    return () => subscription.unsubscribe();
  }, []);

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
    const { error } = await supabase.auth.signOut();
    if (error) throw error;

    // Clear feed cache on logout
    await clearFeedCache();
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
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut, resetPassword, updatePassword }}>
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
