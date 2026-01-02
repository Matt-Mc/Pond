import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  colorScheme: 'light' | 'dark';
  setColorScheme: (scheme: 'light' | 'dark') => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  colorScheme: 'light',
  setColorScheme: () => {},
  themeMode: 'system',
  setThemeMode: () => {},
});

const THEME_STORAGE_KEY = '@pond_theme_mode';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [colorScheme, setColorSchemeState] = useState<'light' | 'dark'>('light');

  // Public API for setColorScheme that will be exported
  const setColorScheme = async (scheme: 'light' | 'dark') => {
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, scheme);
      setThemeModeState(scheme);
      setColorSchemeState(scheme);
    } catch (error) {
      console.error('Error saving color scheme:', error);
    }
  };

  // Load theme mode from storage on mount
  useEffect(() => {
    loadThemeMode();
  }, []);

  // Listen for system theme changes (web only)
  useEffect(() => {
    if (Platform.OS === 'web' && themeMode === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

      // Set initial value
      setColorSchemeState(mediaQuery.matches ? 'dark' : 'light');

      // Listen for changes
      const handleChange = (e: MediaQueryListEvent) => {
        setColorSchemeState(e.matches ? 'dark' : 'light');
      };

      mediaQuery.addEventListener('change', handleChange);

      return () => {
        mediaQuery.removeEventListener('change', handleChange);
      };
    }
  }, [themeMode]);

  // Apply color scheme to document (web only)
  useEffect(() => {
    if (Platform.OS === 'web') {
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(colorScheme);
    }
  }, [colorScheme]);

  const loadThemeMode = async () => {
    try {
      const storedMode = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (storedMode && (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system')) {
        setThemeModeState(storedMode as ThemeMode);

        // Set initial color scheme
        if (storedMode === 'system') {
          if (Platform.OS === 'web') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            setColorSchemeState(prefersDark ? 'dark' : 'light');
          } else {
            setColorSchemeState('light'); // Default for mobile
          }
        } else {
          setColorSchemeState(storedMode as 'light' | 'dark');
        }
      }
    } catch (error) {
      console.error('Error loading theme mode:', error);
    }
  };

  const setThemeMode = async (mode: ThemeMode) => {
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
      setThemeModeState(mode);

      // Update color scheme based on new mode
      if (mode === 'system') {
        if (Platform.OS === 'web') {
          const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          setColorSchemeState(prefersDark ? 'dark' : 'light');
        } else {
          setColorSchemeState('light');
        }
      } else {
        setColorSchemeState(mode);
      }
    } catch (error) {
      console.error('Error saving theme mode:', error);
    }
  };

  return (
    <ThemeContext.Provider value={{ colorScheme, setColorScheme, themeMode, setThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
