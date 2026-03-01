import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { vars } from 'nativewind';
import {
  buildPondCssVars,
  getPondThemeState,
  interpolatePalette,
  PondThemeState,
} from './pondTheme';

function defaultNowProvider() {
  return new Date();
}

const THEME_TRANSITION_MS = 2200;

const PondThemeContext = createContext<PondThemeState>(
  getPondThemeState(defaultNowProvider())
);

export function PondThemeProvider({
  children,
  nowProvider,
}: {
  children: React.ReactNode;
  nowProvider?: () => Date;
}) {
  const getNow = nowProvider ?? defaultNowProvider;
  const [currentTime, setCurrentTime] = useState(() => getNow());
  const targetTheme = useMemo(() => getPondThemeState(currentTime), [currentTime]);
  const [renderTheme, setRenderTheme] = useState<PondThemeState>(targetTheme);
  const animationFrameRef = useRef<number | null>(null);
  const renderThemeRef = useRef<PondThemeState>(targetTheme);

  useEffect(() => {
    setCurrentTime(getNow());

    const interval = setInterval(() => {
      setCurrentTime(getNow());
    }, 30000);

    return () => clearInterval(interval);
  }, [getNow]);

  useEffect(() => {
    const startTheme = renderThemeRef.current;
    const startTime = Date.now();

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / THEME_TRANSITION_MS, 1);
      const easedProgress = progress * progress * (3 - 2 * progress);
      const nextNightBlend =
        startTheme.nightBlend +
        (targetTheme.nightBlend - startTheme.nightBlend) * easedProgress;
      const nextTheme: PondThemeState = {
        phase: targetTheme.phase,
        nightBlend: nextNightBlend,
        palette: interpolatePalette(startTheme.palette, targetTheme.palette, easedProgress),
        isDarkStatusBar: nextNightBlend < 0.45,
      };

      renderThemeRef.current = nextTheme;
      setRenderTheme(nextTheme);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }

      animationFrameRef.current = null;
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [targetTheme]);

  return (
    <PondThemeContext.Provider value={renderTheme}>
      <View
        style={[
          vars(buildPondCssVars(renderTheme.palette)) as any,
          { flex: 1, backgroundColor: renderTheme.palette.page },
        ]}
      >
        {children}
      </View>
    </PondThemeContext.Provider>
  );
}

export function usePondTheme() {
  return useContext(PondThemeContext);
}
