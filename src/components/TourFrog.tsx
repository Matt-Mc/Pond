import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import { FROG_IMAGE, JUMPING_FROG_IMAGE } from '../constants/assets';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function TourFrog({ jumping, onLand }: { jumping: boolean; onLand: () => void }) {
  const { palette, motionScale } = usePondTheme();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    progress.setValue(0);
    if (!jumping) return;
    if (!motionScale) { onLand(); return; }
    const hop = Animated.timing(progress, {
      toValue: 1, duration: 940, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web',
    });
    hop.start(({ finished }) => { if (finished) onLand(); });
    return () => hop.stop();
  }, [jumping, motionScale, onLand, progress]);

  const track = (times: number[], values: number[]) => progress.interpolate({ inputRange: times, outputRange: values });
  const air = track([0, 0.18, 0.24, 0.66, 0.72, 1], [0, 0, 1, 1, 0, 0]);
  const rise = track([0, 0.14, 0.25, 0.36, 0.44, 0.52, 0.61, 0.71, 0.77, 0.86, 1],
    [0, 4, -21, -37, -41, -39, -27, 1, 3, 0, 0].map(y => y * motionScale));
  const stretch = track([0, 0.14, 0.24, 0.42, 0.68, 0.74, 0.83, 1],
    [1, 0.8, 1.13, 1, 1.06, 0.83, 1.03, 1].map(s => 1 + (s - 1) * motionScale));
  const ripple = track([0, 0.7, 0.75, 1], [0, 0, 0.46 * motionScale, 0]);
  const spread = track([0, 0.7, 1], [0.6, 0.6, 1 + 0.7 * motionScale]);
  return <View accessible={false} pointerEvents="none" style={styles.stage}>
    <Animated.View style={[styles.ripple, { borderColor: palette.waterDeep, opacity: ripple,
      transform: [{ scaleX: spread }, { scaleY: spread }] }]} />
    <Animated.View testID="tour-frog" style={[styles.sprite, { transform: [{ translateY: rise }, { scaleY: stretch }] }]}>
      <Animated.Image source={FROG_IMAGE} accessible={false} resizeMode="contain"
        style={[styles.rest, { opacity: Animated.subtract(1, air) }]} />
      <Animated.View style={[styles.airFrame, { opacity: air }]}>
        <Image accessible={false} source={JUMPING_FROG_IMAGE} resizeMode="contain" style={styles.air} />
      </Animated.View>
    </Animated.View>
  </View>;
}

// Align the feet in the two original mascot drawings. Clip the printed shadow on the airborne pose.
const styles = StyleSheet.create({
  stage: { width: 142, height: 108, marginBottom: 16 },
  sprite: { width: 120, height: 80, position: 'absolute', bottom: 7 },
  rest: { width: 120, height: 120, position: 'absolute', top: 9 },
  airFrame: { width: 120, height: 84, overflow: 'hidden', position: 'absolute', bottom: 0 },
  air: { width: 108, height: 108, marginLeft: 6 },
  ripple: { position: 'absolute', bottom: 2, left: 23, width: 74, height: 12, borderRadius: 100, borderWidth: 1.5 },
});
