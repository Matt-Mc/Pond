import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Session, User, Provider } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { Platform } from 'react-native';
import { Profile } from '../types/database';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  profileLoading: boolean;
  loading: boolean;
  isAuthenticated: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, redirectTo?: string) => Promise<{ requiresEmailConfirmation: boolean }>;
  signInWithProvider: (provider: Provider, redirectTo?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setCachedProfile: (updates: Partial<Profile>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const userId = user?.id;
    if (!userId) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, bio, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error loading cached profile:', error.message);
        return;
      }

      setProfile(data || null);
    } catch (error) {
      console.error('Unexpected error loading cached profile:', error);
    } finally {
      setProfileLoading(false);
    }
  }, [user?.id]);

  const setCachedProfile = useCallback((updates: Partial<Profile>) => {
    setProfile(prev => (prev ? { ...prev, ...updates } : prev));
  }, []);

  useEffect(() => {
    // Get initial session
    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Error getting initial session:', error.message);
          setUser(null);
          setSession(null);
          setProfile(null);
        } else if (session) {
          setSession(session);
          setUser(session.user);
          const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('id, display_name, avatar_url, bio, created_at, updated_at')
            .eq('id', session.user.id)
            .maybeSingle();

          if (profileError) {
            console.error('Error loading initial profile:', profileError.message);
          } else {
            setProfile(profileData || null);
          }
        }
      } catch (error) {
        console.error('Unexpected error during auth initialization:', error);
        setUser(null);
        setSession(null);
        setProfile(null);
      } finally {
        setProfileLoading(false);
        setLoading(false);
      }
    };

    initializeAuth();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (!session?.user) {
          setProfile(null);
          setProfileLoading(false);
        } else {
          setProfileLoading(true);
          void (async () => {
            try {
              const { data, error } = await supabase
                .from('profiles')
                .select('id, display_name, avatar_url, bio, created_at, updated_at')
                .eq('id', session.user.id)
                .maybeSingle();

              if (error) {
                console.error('Error refreshing auth profile:', error.message);
                return;
              }

              setProfile(data || null);
            } finally {
              setProfileLoading(false);
            }
          })();
        }
        setLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw new Error(`Failed to sign in: ${error.message}`);
    }
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, redirectTo?: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
    });

    if (error) {
      throw new Error(`Failed to create account: ${error.message}`);
    }

    return {
      requiresEmailConfirmation: !data.session,
    };
  }, []);

  const signInWithProvider = useCallback(async (provider: Provider, returnUrl?: string) => {
    const redirectUrl = Platform.OS === 'web' 
      ? returnUrl || `${window.location.origin}/`
      : 'pond://auth/callback';

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: false,
      },
    });

    if (error) {
      throw new Error(`Failed to sign in with ${provider}: ${error.message}`);
    }
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(`Failed to sign out: ${error.message}`);
    }
    // State will be updated by onAuthStateChange listener
  }, []);

  const value: AuthContextType = {
    user,
    session,
    profile,
    profileLoading,
    loading,
    isAuthenticated: !!user,
    signInWithEmail,
    signUpWithEmail,
    signInWithProvider,
    signOut,
    refreshProfile,
    setCachedProfile,
  };

  return (
    <AuthContext.Provider value={value}>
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
