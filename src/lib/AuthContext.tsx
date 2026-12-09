import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Session, User, Provider } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { supabase } from './supabase';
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

async function fetchProfileRow(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url, bio, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) { console.error('Error loading profile:', error.message); return undefined; }
  return data || null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadUserProfile = useCallback(async (userId?: string) => {
    if (!userId) { setProfile(null); setProfileLoading(false); return; }
    setProfileLoading(true);
    try {
      const data = await fetchProfileRow(userId);
      if (data !== undefined) setProfile(data);
    } catch (e) { console.error('Unexpected error loading cached profile:', e); }
    finally { setProfileLoading(false); }
  }, []);

  const refreshProfile = useCallback(() => loadUserProfile(user?.id), [loadUserProfile, user?.id]);
  const setCachedProfile = useCallback((updates: Partial<Profile>) => {
    setProfile(prev => (prev ? { ...prev, ...updates } : prev));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data: { session: s }, error } = await supabase.auth.getSession();
        if (error || !s) {
          if (error) console.error('Error getting initial session:', error.message);
          setUser(null); setSession(null); setProfile(null);
        } else {
          setSession(s); setUser(s.user);
          const data = await fetchProfileRow(s.user.id);
          if (data !== undefined) setProfile(data);
        }
      } catch (e) {
        console.error('Unexpected error during auth initialization:', e);
        setUser(null); setSession(null); setProfile(null);
      } finally { setProfileLoading(false); setLoading(false); }
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      void loadUserProfile(s?.user?.id);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [loadUserProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(`Failed to sign in: ${error.message}`);
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, redirectTo?: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password, options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
    });
    if (error) throw new Error(`Failed to create account: ${error.message}`);
    return { requiresEmailConfirmation: !data.session };
  }, []);

  const signInWithProvider = useCallback(async (provider: Provider, returnUrl?: string) => {
    const redirectTo = Platform.OS === 'web' ? returnUrl || `${window.location.origin}/` : 'pond://auth/callback';
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: false } });
    if (error) throw new Error(`Failed to sign in with ${provider}: ${error.message}`);
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(`Failed to sign out: ${error.message}`);
  }, []);

  return (
    <AuthContext.Provider value={{
      user, session, profile, profileLoading, loading, isAuthenticated: !!user,
      signInWithEmail, signUpWithEmail, signInWithProvider, signOut, refreshProfile, setCachedProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
