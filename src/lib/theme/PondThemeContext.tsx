import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { vars } from 'nativewind';
import { buildPondCssVars, getPondThemeState, PondThemeState } from './pondTheme';
import { APPEARANCE_KEY, AppearancePreferences, DEFAULT_APPEARANCE, getMotionScale, parseAppearance } from './appearance';
import type { ResolvedSky } from './skyCatalogue';

interface PondThemeContextValue extends PondThemeState {
  appearance: AppearancePreferences;
  automaticSky: ResolvedSky;
  setAppearance: (update: Partial<AppearancePreferences>) => void;
  motionScale: number;
  reducedMotion: boolean;
  appearanceError: string | null;
}

const defaultNow = () => new Date();
const defaultTheme = getPondThemeState(defaultNow());
const restoreError = 'Appearance could not be restored on this device.';
const saveError = 'Your appearance changed, but could not be saved on this device.';
const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const useBrowserLayoutEffect = isWeb ? useLayoutEffect : useEffect;
const PondThemeContext = createContext<PondThemeContextValue>({
  ...defaultTheme, automaticSky: defaultTheme.sky, appearance: DEFAULT_APPEARANCE,
  setAppearance: () => {}, motionScale: 0, reducedMotion: false, appearanceError: null,
});

function readInitialAppearance() {
  try {
    const value = isWeb ? window.localStorage.getItem(APPEARANCE_KEY) : null;
    return { appearance: parseAppearance(value), appearanceError: null };
  } catch {
    return { appearance: DEFAULT_APPEARANCE, appearanceError: restoreError };
  }
}

export function PondThemeProvider({ children, nowProvider = defaultNow }: {
  children: React.ReactNode; nowProvider?: () => Date;
}) {
  const [now, setNow] = useState(nowProvider);
  const [initial] = useState(readInitialAppearance);
  const [appearance, setPreferences] = useState(initial.appearance);
  const [ready, setReady] = useState(Platform.OS === 'web');
  const [reducedMotion, setReducedMotion] = useState(true);
  const [active, setActive] = useState(isWeb ? !document.hidden : AppState.currentState === 'active');
  const [appearanceError, setAppearanceError] = useState<string | null>(initial.appearanceError);
  const pending = useRef<Partial<AppearancePreferences> | null>(ready ? null : {});
  const preferences = useRef(appearance);
  const writes = useRef(Promise.resolve());

  function save(next: AppearancePreferences) {
    const value = JSON.stringify(next);
    if (isWeb) {
      try {
        window.localStorage.setItem(APPEARANCE_KEY, value);
        setAppearanceError(null);
      } catch {
        setAppearanceError(saveError);
      }
      return;
    }
    writes.current = writes.current.then(() => AsyncStorage.setItem(APPEARANCE_KEY, value))
      .then(() => setAppearanceError(null), () => setAppearanceError(saveError));
  }

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    function finishRestore(saved: AppearancePreferences) {
      if (!mounted) return;
      const edits = pending.current;
      pending.current = null;
      const next = { ...saved, ...edits };
      preferences.current = next;
      setPreferences(next);
      setReady(true);
      if (edits && Object.keys(edits).length) save(next);
    }
    AsyncStorage.getItem(APPEARANCE_KEY).then(value => finishRestore(parseAppearance(value)), () => {
      if (mounted) setAppearanceError(restoreError);
      finishRestore(DEFAULT_APPEARANCE);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    const update = () => setNow(nowProvider());
    const interval = setInterval(() => {
      if (isWeb ? !document.hidden : AppState.currentState === 'active') update();
    }, 30000);
    if (isWeb) {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const motion = () => setReducedMotion(query.matches);
      const visibility = () => {
        setActive(!document.hidden);
        if (!document.hidden) update();
      };
      motion();
      visibility();
      query.addEventListener('change', motion);
      document.addEventListener('visibilitychange', visibility);
      return () => {
        clearInterval(interval);
        query.removeEventListener('change', motion);
        document.removeEventListener('visibilitychange', visibility);
      };
    }
    const app = AppState.addEventListener('change', state => {
      setActive(state === 'active');
      if (state === 'active') update();
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReducedMotion(value); }).catch(() => {});
    const accessibility = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { mounted = false; clearInterval(interval); app.remove(); accessibility.remove(); };
  }, [nowProvider]);

  const automatic = useMemo(() => getPondThemeState(now), [now]);
  const fixed = useMemo(() => appearance.lighting === 'automatic' ? null : getPondThemeState(new Date(0), appearance.lighting),
    [appearance.lighting]);
  const theme = fixed ?? automatic;
  const motionScale = getMotionScale(appearance.atmosphere, reducedMotion, active);
  const cssVars = useMemo(() => buildPondCssVars(theme.palette), [theme.palette]);
  useBrowserLayoutEffect(() => {
    if (!isWeb) return;
    Object.entries(cssVars).forEach(([key, value]) => document.documentElement.style.setProperty(key, value));
    document.documentElement.dataset.pondMotion = motionScale ? 'on' : 'off';
    document.documentElement.style.colorScheme = theme.isDarkStatusBar ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.page);
  }, [cssVars, motionScale, theme.isDarkStatusBar, theme.palette.page]);

  if (!ready) return null;
  return <PondThemeContext.Provider value={{
    ...theme, automaticSky: automatic.sky, appearance, reducedMotion, motionScale, appearanceError,
    setAppearance: update => {
      const next = { ...preferences.current, ...update };
      preferences.current = next;
      setPreferences(next);
      if (pending.current) pending.current = { ...pending.current, ...update };
      else save(next);
    },
  }}>
    <View style={[vars(cssVars), { flex: 1, backgroundColor: theme.palette.page }]}>{children}</View>
  </PondThemeContext.Provider>;
}

export function usePondTheme() { return useContext(PondThemeContext); }
