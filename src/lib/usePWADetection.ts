import { useState, useEffect } from 'react';
import { Platform } from 'react-native';

interface PWAStatus {
  isPWA: boolean;
  isStandalone: boolean;
  isIOSStandalone: boolean;
  displayMode: 'browser' | 'standalone' | 'minimal-ui' | 'fullscreen' | 'unknown';
}

/**
 * Hook to detect if the app is running as an installed PWA
 *
 * @returns {PWAStatus} Object containing PWA detection status
 *
 * @example
 * ```tsx
 * const { isPWA, displayMode } = usePWADetection();
 *
 * if (isPWA) {
 *   console.log('Running as installed PWA!');
 * }
 * ```
 */
export function usePWADetection(): PWAStatus {
  const [status, setStatus] = useState<PWAStatus>({
    isPWA: false,
    isStandalone: false,
    isIOSStandalone: false,
    displayMode: 'unknown',
  });

  useEffect(() => {
    // Only check on web platform
    if (Platform.OS !== 'web') {
      setStatus({
        isPWA: false,
        isStandalone: false,
        isIOSStandalone: false,
        displayMode: 'browser',
      });
      return;
    }

    // Check if running in standalone mode (PWA installed)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

    // Check iOS standalone mode (Safari specific)
    const isIOSStandalone = (window.navigator as any).standalone === true;

    // Determine display mode
    let displayMode: PWAStatus['displayMode'] = 'unknown';
    if (window.matchMedia('(display-mode: standalone)').matches) {
      displayMode = 'standalone';
    } else if (window.matchMedia('(display-mode: fullscreen)').matches) {
      displayMode = 'fullscreen';
    } else if (window.matchMedia('(display-mode: minimal-ui)').matches) {
      displayMode = 'minimal-ui';
    } else if (window.matchMedia('(display-mode: browser)').matches) {
      displayMode = 'browser';
    }

    const isPWA = isStandalone || isIOSStandalone;

    setStatus({
      isPWA,
      isStandalone,
      isIOSStandalone,
      displayMode,
    });

    // Log for debugging
    if (isPWA) {
      console.log('🌊 Pond is running as installed PWA', {
        displayMode,
        isStandalone,
        isIOSStandalone,
      });
    }
  }, []);

  return status;
}

/**
 * Simple function to check if running as PWA (for non-React contexts)
 *
 * @returns {boolean} True if running as installed PWA
 */
export function isPWA(): boolean {
  if (typeof window === 'undefined') return false;

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isIOSStandalone = (window.navigator as any).standalone === true;

  return isStandalone || isIOSStandalone;
}
