import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { supabase } from './supabase';

declare global {
  interface Window {
    google?: any;
  }
}

interface UseGoogleOneTapOptions {
  onError?: (error: Error) => void;
  disabled?: boolean; // Disable One Tap when user is already authenticated
}

/**
 * Hook to initialize Google One Tap on web platform.
 * Automatically shows the One Tap popup for returning users.
 * Uses Supabase to authenticate the Google ID token.
 */
export function useGoogleOneTap({ onError, disabled = false }: UseGoogleOneTapOptions = {}) {
  const isInitializedRef = useRef(false);
  const scriptLoadedRef = useRef(false);

  useEffect(() => {
    // Only run on web platform and when not disabled
    if (Platform.OS !== 'web' || disabled) {
      return;
    }

    // Don't initialize if already done
    if (isInitializedRef.current) {
      return;
    }

    // Load Google Identity Services script
    const loadGoogleScript = () => {
      if (scriptLoadedRef.current || window.google) {
        initializeGoogleOneTap();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        scriptLoadedRef.current = true;
        initializeGoogleOneTap();
      };
      script.onerror = () => {
        const error = new Error('Failed to load Google Identity Services');
        console.error('Google One Tap script load error:', error);
        onError?.(error);
      };
      document.head.appendChild(script);
    };

    // Initialize Google One Tap
    const initializeGoogleOneTap = () => {
      if (!window.google || isInitializedRef.current) {
        return;
      }

      try {
        window.google.accounts.id.initialize({
          client_id: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '',
          callback: handleCredentialResponse,
          auto_select: true,
          cancel_on_tap_outside: false,
        });

        // Display the One Tap dialog
        window.google.accounts.id.prompt((notification: any) => {
          if (notification.isNotDisplayed()) {
            console.log('Google One Tap not displayed:', notification.getNotDisplayedReason());
          } else if (notification.isSkipped()) {
            console.log('Google One Tap skipped:', notification.getSkippedReason());
          }
        });

        isInitializedRef.current = true;
      } catch (error) {
        console.error('Google One Tap initialization error:', error);
        onError?.(error as Error);
      }
    };

    // Handle the credential response from Google One Tap
    const handleCredentialResponse = async (response: any) => {
      try {
        const { credential } = response;

        // Exchange Google ID token with Supabase
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: credential,
        });

        if (error) {
          throw error;
        }

        console.log('Google One Tap authentication successful:', data);
      } catch (error) {
        console.error('Google One Tap authentication error:', error);
        onError?.(error as Error);
      }
    };

    loadGoogleScript();

    // Cleanup function
    return () => {
      // Google One Tap doesn't provide a cleanup method
      // The script stays loaded but won't show prompt again for the session
    };
  }, [onError]);

  return {
    isSupported: Platform.OS === 'web',
  };
}
