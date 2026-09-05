import React, { useEffect } from 'react';
import { Image, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { LOGO_IMAGE } from '../constants/assets';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { usePondScreenActive } from './PondScreen';

export default function FloatingLogoMark({ size = 280 }: { size?: number }) {
  const { palette, motionScale } = usePondTheme();
  const active = usePondScreenActive();
  const drift = useSharedValue(0);
  const amount = active ? motionScale : 0;
  useEffect(() => {
    if (amount) drift.value = withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true);
    else { cancelAnimation(drift); drift.value = 0; }
    return () => cancelAnimation(drift);
  }, [amount]);
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drift.value * -7 * amount }, { rotate: drift.value * amount + 'deg' }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: 0.24 + drift.value * amount * 0.08,
    transform: [{ scaleX: 1 + drift.value * amount * 0.08 }],
  }));
  const rippleHeight = Math.max(18, Math.round(size * 0.09));
  return <View style={{ width: size, height: size * 0.8, alignItems: 'center' }}>
    <Animated.View style={[rippleStyle, { position: 'absolute', bottom: 0, width: size * 0.68, height: rippleHeight,
      borderRadius: 999, backgroundColor: palette.reed }]} />
    <Animated.View style={[logoStyle, { width: size, height: size * 0.72 }]}><Image source={LOGO_IMAGE} accessibilityLabel="Pond frog resting on a lily pad"
      style={{ width: size * 1.2, height: size * 1.2, position: 'absolute', top: -size * 0.27, left: -size * 0.1 }} resizeMode="contain" /></Animated.View>
  </View>;
}
