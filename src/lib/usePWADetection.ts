import { useState, useEffect } from 'react';
import { Platform } from 'react-native';

type DisplayMode = 'browser' | 'standalone' | 'minimal-ui' | 'fullscreen' | 'unknown';
const MODES: DisplayMode[] = ['standalone', 'fullscreen', 'minimal-ui', 'browser'];

export function isPWA(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
}

export function usePWADetection() {
  const [status, setStatus] = useState<{ isPWA: boolean; isStandalone: boolean; isIOSStandalone: boolean; displayMode: DisplayMode }>({
    isPWA: false, isStandalone: false, isIOSStandalone: false, displayMode: 'unknown',
  });

  useEffect(() => {
    if (Platform.OS !== 'web') {
      setStatus({ isPWA: false, isStandalone: false, isIOSStandalone: false, displayMode: 'browser' });
      return;
    }
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const isIOSStandalone = (window.navigator as any).standalone === true;
    const displayMode = MODES.find(m => window.matchMedia(`(display-mode: ${m})`).matches) || 'unknown';
    setStatus({ isPWA: isStandalone || isIOSStandalone, isStandalone, isIOSStandalone, displayMode });
  }, []);

  return status;
}
