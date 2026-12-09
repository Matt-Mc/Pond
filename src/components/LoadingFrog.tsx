import React, { useEffect } from 'react';
import { View, Text, Image } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, cancelAnimation, withSequence, withTiming, Easing, withDelay } from 'react-native-reanimated';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { usePondScreenActive } from './PondScreen';
import { JUMPING_FROG_IMAGE } from '../constants/assets';

export default function LoadingFrog({ message = 'Loading...', size = 150, showQuote = true }: { message?: string; size?: number; showQuote?: boolean }) {
  const { motionScale } = usePondTheme();
  const active = usePondScreenActive();
  const y = useSharedValue(0);

  useEffect(() => {
    if (!motionScale || !active) { cancelAnimation(y); y.value = 0; return; }
    y.value = withRepeat(withSequence(
      withTiming(-8 * motionScale, { duration: 1200, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 600, easing: Easing.in(Easing.quad) }),
      withDelay(200, withTiming(0, { duration: 0 })),
    ), -1, false);
    return () => cancelAnimation(y);
  }, [motionScale, active]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View className="items-center justify-center p-6">
      <Animated.View style={style}><Image source={JUMPING_FROG_IMAGE} style={{ width: size, height: size }} resizeMode="contain" /></Animated.View>
      {showQuote && (
        <View className="mt-4 items-center">
          <Text className="text-pond-accent font-heading italic text-lg mb-1">"Slow down."</Text>
          <Text className="text-pond-subtext text-sm font-medium">{message}</Text>
        </View>
      )}
    </View>
  );
}