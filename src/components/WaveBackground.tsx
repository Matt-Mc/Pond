import React, { useEffect } from 'react';
import { View, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';

interface WaveBackgroundProps {
  children: React.ReactNode;
  style?: any;
  className?: string;
}

export default function WaveBackground({ children, style, className }: WaveBackgroundProps) {
  const wave1 = useSharedValue(1);
  const wave2 = useSharedValue(1);
  const wave3 = useSharedValue(1);

  useEffect(() => {
    // Wave 1 - faster pulse
    wave1.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    // Wave 2 - medium pulse with offset
    wave2.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 500 }),
        withTiming(1.2, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    // Wave 3 - slow pulse with different offset
    wave3.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000 }),
        withTiming(1.25, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const wave1Style = useAnimatedStyle(() => ({
    transform: [{ scale: wave1.value }],
    opacity: 0.45,
  }));

  const wave2Style = useAnimatedStyle(() => ({
    transform: [{ scale: wave2.value }],
    opacity: 0.35,
  }));

  const wave3Style = useAnimatedStyle(() => ({
    transform: [{ scale: wave3.value }],
    opacity: 0.25,
  }));

  const getWaveStyle = (gradient: string, fallbackColor: string) =>
    Platform.OS === 'web'
      ? ({ backgroundImage: gradient } as any)
      : { backgroundColor: fallbackColor };

  return (
    <View className={className} style={[{ position: 'relative' }, style]}>
      {/* Wave layers behind */}
      <View
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: '100%',
          height: '100%',
          marginLeft: '-50%',
          marginTop: '-50%',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 0,
        }}
      >
        {/* Wave 3 - Outermost, slowest */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 320,
              height: 320,
              borderRadius: 160,
              ...getWaveStyle(
                'radial-gradient(circle, rgba(29, 78, 216, 0.4) 0%, rgba(30, 64, 175, 0.25) 40%, rgba(30, 64, 175, 0.1) 60%, transparent 75%)',
                'rgba(29, 78, 216, 0.18)'
              ),
            },
            wave3Style,
          ]}
        />
        {/* Wave 2 - Middle, medium speed */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 260,
              height: 260,
              borderRadius: 130,
              ...getWaveStyle(
                'radial-gradient(circle, rgba(37, 99, 235, 0.45) 0%, rgba(29, 78, 216, 0.3) 40%, rgba(29, 78, 216, 0.15) 60%, transparent 75%)',
                'rgba(37, 99, 235, 0.18)'
              ),
            },
            wave2Style,
          ]}
        />
        {/* Wave 1 - Innermost, fastest */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 200,
              height: 200,
              borderRadius: 100,
              ...getWaveStyle(
                'radial-gradient(circle, rgba(59, 130, 246, 0.5) 0%, rgba(37, 99, 235, 0.35) 40%, rgba(37, 99, 235, 0.2) 60%, transparent 75%)',
                'rgba(59, 130, 246, 0.22)'
              ),
            },
            wave1Style,
          ]}
        />
      </View>

      {/* Content on top */}
      <View style={{ position: 'relative', zIndex: 1 }}>
        {children}
      </View>
    </View>
  );
}
