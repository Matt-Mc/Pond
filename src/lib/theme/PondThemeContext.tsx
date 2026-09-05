import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { vars } from 'nativewind';
import { buildPondCssVars, getPondThemeState, getPresetTheme, PondThemeState } from './pondTheme';
import { APPEARANCE_KEY, AppearancePreferences, DEFAULT_APPEARANCE, getMotionScale, parseAppearance } from './appearance';

interface PondThemeContextValue extends PondThemeState {
  appearance: AppearancePreferences;
  setAppearance: (update: Partial<AppearancePreferences>) => void;
  motionScale: number;
  reducedMotion: boolean;
  appearanceError: string | null;
}
const PondThemeContext = createContext<PondThemeContextValue>({
  ...getPondThemeState(new Date()), appearance: DEFAULT_APPEARANCE,
  setAppearance: () => {}, motionScale: 0, reducedMotion: false, appearanceError: null,
});
const defaultNow = () => new Date();

export function PondThemeProvider({ children, nowProvider = defaultNow }: {
  children: React.ReactNode; nowProvider?: () => Date;
}) {
  const [now, setNow] = useState(nowProvider);
  const [appearance, setPreferences] = useState(DEFAULT_APPEARANCE);
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [appearanceError, setAppearanceError] = useState<string | null>(null);
  const changed = useRef(false);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(APPEARANCE_KEY).then(value => {
      if (mounted && !changed.current) setPreferences(parseAppearance(value));
    }).catch(() => { if (mounted) setAppearanceError('Appearance could not be restored on this device.'); })
      .finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!ready || !changed.current) return;
    // Serialize rapid changes so reload cannot restore an older selection.
    writes.current = writes.current.then(() => AsyncStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance)))
      .then(() => setAppearanceError(null))
      .catch(() => setAppearanceError('Your appearance changed, but could not be saved on this device.'));
  }, [appearance, ready]);
  useEffect(() => {
    let mounted = true;
    const update = () => setNow(nowProvider());
    const interval = setInterval(update, 30000);
    const app = AppState.addEventListener('change', state => { setActive(state === 'active'); update(); });
    let cleanupWeb = () => {};
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const motion = () => setReducedMotion(query.matches);
      const visibility = () => { setActive(!document.hidden); update(); };
      motion(); visibility();
      query.addEventListener('change', motion);
      document.addEventListener('visibilitychange', visibility);
      cleanupWeb = () => { query.removeEventListener('change', motion); document.removeEventListener('visibilitychange', visibility); };
    } else {
      AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReducedMotion(value); }).catch(() => {});
    }
    const accessibility = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { mounted = false; clearInterval(interval); app.remove(); accessibility.remove(); cleanupWeb(); };
  }, [nowProvider]);

  const theme = useMemo(() => appearance.lighting === 'automatic' ? getPondThemeState(now) : getPresetTheme(appearance.lighting), [now, appearance.lighting]);
  const motionScale = getMotionScale(appearance.atmosphere, reducedMotion, active);
  const cssVars = useMemo(() => buildPondCssVars(theme.palette), [theme.palette]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    // Portals and the browser canvas share the app theme.
    Object.entries(cssVars).forEach(([key, value]) => document.documentElement.style.setProperty(key, value));
    document.documentElement.dataset.pondMotion = motionScale ? 'on' : 'off';
    document.documentElement.style.colorScheme = theme.isDarkStatusBar ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.page);
  }, [cssVars, motionScale, theme.isDarkStatusBar, theme.palette.page]);
  return <PondThemeContext.Provider value={{ ...theme, appearance, reducedMotion, motionScale, appearanceError,
    setAppearance: update => { changed.current = true; setPreferences(previous => ({ ...previous, ...update })); },
  }}>
    <View style={[vars(cssVars) as any, { flex: 1, backgroundColor: theme.palette.page }]}>{children}</View>
  </PondThemeContext.Provider>;
}
export function usePondTheme() { return useContext(PondThemeContext); }
