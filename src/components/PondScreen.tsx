import React, { createContext, useContext } from 'react';
import { Platform, ScrollView, ScrollViewProps, useWindowDimensions, View, ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { SharedValue, useSharedValue } from 'react-native-reanimated';
import PondScene, { compactHeroWidth, SceneVariant } from './PondScene';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const ScrollContext = createContext<SharedValue<number> | null>(null);
const ActiveContext = createContext(true);
export const usePondScreenActive = () => useContext(ActiveContext);

export default function PondScreen({ children, variant = 'quiet', style, ...props }: ViewProps & { variant?: SceneVariant; className?: string }) {
  const scrollY = useSharedValue(0);
  const { width } = useWindowDimensions();
  const active = useIsFocused();
  const { palette } = usePondTheme();
  const backgroundColor = palette.page;
  const screen = <View {...props} style={[{ flex: 1, backgroundColor, overflow: 'hidden' }, style]}>
    <PondScene variant={variant} scrollY={scrollY} active={active} />
    {children}
    {variant === 'hero' && width < compactHeroWidth && <View pointerEvents="none" style={{ height: 88, flexShrink: 0 }} />}
  </View>;
  return <ActiveContext.Provider value={active}><ScrollContext.Provider value={scrollY}>
    {Platform.OS === 'web' ? screen : <SafeAreaView style={{ flex: 1, backgroundColor }}>{screen}</SafeAreaView>}
  </ScrollContext.Provider></ActiveContext.Provider>;
}
export function PondScrollView({ onScroll, ...props }: ScrollViewProps & { className?: string }) {
  const scrollY = useContext(ScrollContext);
  return <ScrollView {...props} scrollEventThrottle={16} onScroll={event => {
    if (scrollY) scrollY.value = event.nativeEvent.contentOffset.y;
    onScroll?.(event);
  }} />;
}
