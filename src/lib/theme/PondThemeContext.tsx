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
const RESTORE_ERR = 'Appearance could not be restored on this device.';
const SAVE_ERR = 'Your appearance changed, but could not be saved on this device.';
const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const useBrowserLayoutEffect = isWeb ? useLayoutEffect : useEffect;
const PondThemeContext = createContext<PondThemeContextValue>({
  ...defaultTheme, automaticSky: defaultTheme.sky, appearance: DEFAULT_APPEARANCE,
  setAppearance: () => {}, motionScale: 0, reducedMotion: false, appearanceError: null,
});

function readInitialAppearance() {
  try { return { appearance: parseAppearance(isWeb ? window.localStorage.getItem(APPEARANCE_KEY) : null), appearanceError: null }; }
  catch { return { appearance: DEFAULT_APPEARANCE, appearanceError: RESTORE_ERR }; }
}

export function PondThemeProvider({ children, nowProvider = defaultNow }: { children: React.ReactNode; nowProvider?: () => Date }) {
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

  const save = (next: AppearancePreferences) => {
    const raw = JSON.stringify(next);
    if (isWeb) {
      try { window.localStorage.setItem(APPEARANCE_KEY, raw); setAppearanceError(null); }
      catch { setAppearanceError(SAVE_ERR); }
      return;
    }
    writes.current = writes.current.then(() => AsyncStorage.setItem(APPEARANCE_KEY, raw))
      .then(() => setAppearanceError(null), () => setAppearanceError(SAVE_ERR));
  };

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    const finish = (saved: AppearancePreferences) => {
      if (!mounted) return;
      const edits = pending.current; pending.current = null;
      const next = { ...saved, ...edits };
      preferences.current = next; setPreferences(next); setReady(true);
      if (edits && Object.keys(edits).length) save(next);
    };
    AsyncStorage.getItem(APPEARANCE_KEY).then(v => finish(parseAppearance(v)), () => {
      if (mounted) setAppearanceError(RESTORE_ERR);
      finish(DEFAULT_APPEARANCE);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    const tick = () => setNow(nowProvider());
    const timer = setInterval(() => { if (isWeb ? !document.hidden : AppState.currentState === 'active') tick(); }, 30_000);
    if (isWeb) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onMotion = () => setReducedMotion(mq.matches);
      const onVis = () => { setActive(!document.hidden); if (!document.hidden) tick(); };
      onMotion(); onVis();
      mq.addEventListener('change', onMotion);
      document.addEventListener('visibilitychange', onVis);
      return () => { clearInterval(timer); mq.removeEventListener('change', onMotion); document.removeEventListener('visibilitychange', onVis); };
    }
    const app = AppState.addEventListener('change', s => { setActive(s === 'active'); if (s === 'active') tick(); });
    AccessibilityInfo.isReduceMotionEnabled().then(v => mounted && setReducedMotion(v)).catch(() => {});
    const acc = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { mounted = false; clearInterval(timer); app.remove(); acc.remove(); };
  }, [nowProvider]);

  const automatic = useMemo(() => getPondThemeState(now), [now]);
  const fixed = useMemo(() => appearance.lighting === 'automatic' ? null : getPondThemeState(new Date(0), appearance.lighting), [appearance.lighting]);
  const theme = fixed ?? automatic;
  const motionScale = getMotionScale(appearance.atmosphere, reducedMotion, active);
  const cssVars = useMemo(() => buildPondCssVars(theme.palette), [theme.palette]);

  useBrowserLayoutEffect(() => {
    if (!isWeb) return;
    Object.entries(cssVars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
    document.documentElement.dataset.pondMotion = motionScale ? 'on' : 'off';
    document.documentElement.style.colorScheme = theme.isDarkStatusBar ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.page);
  }, [cssVars, motionScale, theme.isDarkStatusBar, theme.palette.page]);

  if (!ready) return null;
  return (
    <PondThemeContext.Provider value={{
      ...theme, automaticSky: automatic.sky, appearance, reducedMotion, motionScale, appearanceError,
      setAppearance: update => {
        const next = { ...preferences.current, ...update };
        preferences.current = next; setPreferences(next);
        if (pending.current) pending.current = { ...pending.current, ...update };
        else save(next);
      },
    }}>
      <View style={[vars(cssVars), { flex: 1, backgroundColor: theme.palette.page }]}>{children}</View>
    </PondThemeContext.Provider>
  );
}

export const usePondTheme = () => useContext(PondThemeContext);
