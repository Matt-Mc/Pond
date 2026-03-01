import React, { useEffect } from 'react';
import { Image, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LOGO_IMAGE } from '../constants/assets';
import { usePondTheme } from '../lib/theme/PondThemeContext';

interface FloatingLogoMarkProps {
  size?: number;
}

export default function FloatingLogoMark({ size = 280 }: FloatingLogoMarkProps) {
  const { palette } = usePondTheme();
  const scale = useSharedValue(1);
  const bobY = useSharedValue(0);
  const driftX = useSharedValue(0);
  const tilt = useSharedValue(0);
  const rippleScale = useSharedValue(1);
  const rippleOpacity = useSharedValue(0.35);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.02, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    bobY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(6, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    driftX.value = withRepeat(
      withSequence(
        withTiming(5, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
        withTiming(-4, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    tilt.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1.4, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    rippleScale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.96, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    rippleOpacity.value = withRepeat(
      withSequence(
        withTiming(0.24, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.38, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.3, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, []);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bobY.value },
      { translateX: driftX.value },
      { rotate: `${tilt.value}deg` },
      { scale: scale.value },
    ],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: rippleOpacity.value,
    transform: [{ scaleX: rippleScale.value }],
  }));

  const rippleWidth = Math.round(size * 0.68);
  const rippleHeight = Math.max(18, Math.round(size * 0.09));

  return (
    <View
      style={{
        width: size,
        height: size + rippleHeight + 16,
        alignItems: 'center',
        justifyContent: 'flex-start',
      }}
    >
      <Animated.View
        style={[
          rippleStyle,
          {
            position: 'absolute',
            bottom: 0,
            width: rippleWidth,
            height: rippleHeight,
            borderRadius: 999,
            backgroundColor: palette.glow,
          },
        ]}
      />
      <Animated.View style={logoStyle}>
        <Image
          source={LOGO_IMAGE}
          style={{ width: size, height: size }}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}
