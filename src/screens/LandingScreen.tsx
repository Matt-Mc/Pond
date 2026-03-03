// Primary landing design: Water
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { LOGO_IMAGE } from '../constants/assets';
import { ScreenProps } from '../navigation/types';
import Footer from '../components/Footer';
import FloatingLogoMark from '../components/FloatingLogoMark';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

function GlowOrb({
  size,
  left,
  top,
  delay,
  color,
}: {
  size: number;
  left: number;
  top: number;
  delay: number;
  color: string;
}) {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.8);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(0.6, { duration: 1500 }));
    scale.value = withDelay(delay, withTiming(1, { duration: 2000, easing: Easing.out(Easing.cubic) }));
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left,
          top,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export default function LandingScreen({ navigation }: ScreenProps<'Landing'>) {
  const Container = SafeAreaView;
  const { palette, nightBlend } = usePondTheme();
  const accentForeground = nightBlend >= 0.45 ? '#F5FBF8' : palette.page;

  return (
    <Container style={{ flex: 1, backgroundColor: palette.page }}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: palette.page,
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '60%',
            backgroundColor: palette.surfaceMuted,
            opacity: 0.5,
          }}
        />
      </View>

      <GlowOrb size={200} left={-50} top={100} delay={0} color={palette.glow} />
      <GlowOrb size={150} left={SCREEN_WIDTH - 100} top={200} delay={300} color={palette.glow} />
      <GlowOrb size={100} left={50} top={500} delay={600} color={palette.glow} />

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 50, paddingTop: 60, paddingHorizontal: 32 }}>
        <Animated.View entering={FadeIn.delay(200).duration(800)} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Image source={LOGO_IMAGE} style={{ width: 28, height: 28 }} resizeMode="contain" />
          <Text
            style={{
              fontSize: 20,
              fontWeight: '500',
              color: palette.textSoft,
              marginLeft: 10,
              letterSpacing: 1,
            }}
          >
            pond
          </Text>
        </Animated.View>
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: 100,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexGrow: 1,
            minHeight: Math.max(SCREEN_HEIGHT - 100, 560),
            justifyContent: 'center',
            paddingHorizontal: 32,
            paddingBottom: 40,
            marginTop: -150,
            paddingTop: 150,
          }}
        >
          <View style={{ maxWidth: 400, alignSelf: 'center', width: '100%' }}>
            <Animated.View
              entering={FadeIn.delay(300).duration(1000)}
              style={{ alignItems: 'center', marginBottom: 40 }}
            >
              <FloatingLogoMark size={280} />
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(400).duration(800)} style={{ alignItems: 'center', marginBottom: 28 }}>
              <Text
                style={{
                  fontSize: 36,
                  fontWeight: '300',
                  color: palette.text,
                  textAlign: 'center',
                  letterSpacing: 1,
                  marginBottom: 4,
                }}
              >
                Take it slow
              </Text>
              <Text
                style={{
                  fontSize: 36,
                  fontWeight: '500',
                  color: palette.textSoft,
                  textAlign: 'center',
                  letterSpacing: 1,
                }}
              >
                Connect deeply
              </Text>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(500).duration(800)} style={{ marginBottom: 36 }}>
              <Text
                style={{
                  fontSize: 16,
                  color: palette.subtext,
                  textAlign: 'center',
                  lineHeight: 26,
                }}
              >
                A peaceful space for meaningful moments with friends.{'\n'}
                Five thoughtful posts each day.{'\n'}
                No rush, just presence.
              </Text>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(600).duration(800)} style={{ alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => {
                  navigation.navigate('Login');

                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, '', '/login');
                  }
                }}
                style={{
                  backgroundColor: palette.accent,
                  paddingHorizontal: 48,
                  paddingVertical: 16,
                  borderRadius: 28,
                  minWidth: 280,
                  shadowColor: palette.accent,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.25,
                  shadowRadius: 12,
                }}
              >
                <Text
                  style={{
                    color: accentForeground,
                    fontSize: 16,
                    fontWeight: '600',
                    textAlign: 'center',
                    letterSpacing: 0.5,
                  }}
                >
                  Log in to Pond
                </Text>
              </TouchableOpacity>

              <Text
                style={{
                  marginTop: 12,
                  fontSize: 14,
                  color: palette.subtext,
                  textAlign: 'center',
                  lineHeight: 20,
                }}
              >
                Email/password and Google sign-in are both available.
              </Text>
            </Animated.View>

            <Animated.View
              entering={FadeInUp.delay(700).duration(800)}
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'center',
                marginTop: 40,
                gap: 12,
              }}
            >
              {[
                { text: '5 posts daily', icon: '🕰️' },
                { text: '100 friends', icon: '👥' },
                { text: 'No algorithms', icon: '🌿' },
              ].map((feature, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                  }}
                >
                  <Text style={{ fontSize: 16 }}>{feature.icon}</Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: palette.textSoft,
                      letterSpacing: 0.3,
                      fontWeight: '500',
                    }}
                  >
                    {feature.text}
                  </Text>
                </View>
              ))}
            </Animated.View>
          </View>
        </View>

        <Footer
          onNavigateToPrivacyPolicy={() => navigation.navigate('PrivacyPolicy')}
          onNavigateToTermsOfUse={() => navigation.navigate('TermsOfUse')}
        />
      </ScrollView>
    </Container>
  );
}
