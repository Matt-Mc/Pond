import React, { createContext, useContext, useEffect, useState } from 'react';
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

  // Check if user has appropriate AAL level
  const checkAALLevel = async (): Promise<boolean> => {
    try {
      const { data: aalData, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (error) {
        console.error('Error checking AAL:', error);
        return true; // Default to allowing if check fails
      }

      console.log('AAL check in AuthContext:', aalData);

      // If user needs aal2 but is only at aal1, don't authenticate yet
      if (aalData.currentLevel === 'aal1' && aalData.nextLevel === 'aal2') {
        console.log('User needs 2FA verification (blocking auth)');
        return false;
      }

      // User either doesn't have 2FA or has already verified it
      console.log('User authenticated at', aalData.currentLevel);
      return true;
    } catch (error) {
      console.error('Error in checkAALLevel:', error);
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
      } else {
        setSession(null);
        setUser(null);
      }
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state change event:', event, 'has session:', !!session);

      if (session) {
        let shouldAuthenticate = false;

        // If MFA was just verified, trust the event and authenticate immediately
        if (event === 'MFA_CHALLENGE_VERIFIED') {
          console.log('MFA verified - authenticating user without AAL check');
          shouldAuthenticate = true;
        } else {
          // For other events, check AAL level
          console.log('Checking AAL level for event:', event);
          shouldAuthenticate = await checkAALLevel();
          console.log('AAL check result:', shouldAuthenticate);
        }

        setSession(session);
        setUser(shouldAuthenticate ? session.user : null);
        console.log('Set user:', shouldAuthenticate ? 'YES' : 'NO (needs 2FA)');
      } else {
        setSession(null);
        setUser(null);
        console.log('Set user: NO (no session)');
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    console.log('signIn result:', { data, error });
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
    console.log('signUp result:', { data, error });
    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    console.log('signOut result:', { error });
    if (error) throw error;

    // Clear feed cache on logout
    await clearFeedCache();
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined,
    });
    console.log('resetPassword result:', { error });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    console.log('updatePassword result:', { error });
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
