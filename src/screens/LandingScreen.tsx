import PondScreen, { PondScrollView } from '../components/PondScreen';
// Primary landing design: Water
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, useWindowDimensions } from 'react-native';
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

export default function LandingScreen({ navigation }: ScreenProps<'Landing'>) {
  const Container = PondScreen;
  const { width, height } = useWindowDimensions();
  const compact = width < 600;
  const { palette, nightBlend, motionScale } = usePondTheme();
  const accentForeground = palette.onAccent;

  return (
    <Container variant="hero" style={{ flex: 1, backgroundColor: palette.page }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 50, paddingTop: compact ? 24 : 36, paddingHorizontal: compact ? 24 : 48 }}>
        <Animated.View entering={motionScale ? FadeIn.delay(200).duration(800) : undefined} style={{ flexDirection: 'row', alignItems: 'center' }}>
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

      <PondScrollView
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
            minHeight: Math.max(height - 150, 600),
            justifyContent: 'center',
            paddingHorizontal: 32,
            paddingBottom: 40,
            marginTop: 0,
            paddingTop: 12,
          }}
        >
          <View style={{ maxWidth: 460, alignSelf: 'center', width: '100%' }}>
            <Animated.View
              entering={motionScale ? FadeIn.delay(300).duration(1000) : undefined}
              style={{ alignItems: 'center', marginBottom: 24 }}
            >
              <FloatingLogoMark size={compact ? 190 : 220} />
            </Animated.View>

            <Animated.View entering={motionScale ? FadeInDown.delay(400).duration(800) : undefined} style={{ alignItems: 'center', marginBottom: 28 }}>
              <Text
                style={{
                  fontSize: compact ? 32 : 40,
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
                  fontSize: compact ? 32 : 40,
                  fontWeight: '500',
                  color: palette.textSoft,
                  textAlign: 'center',
                  letterSpacing: 1,
                }}
              >
                Connect deeply
              </Text>
            </Animated.View>

            <Animated.View entering={motionScale ? FadeInUp.delay(500).duration(800) : undefined} style={{ marginBottom: 36 }}>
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

            <Animated.View entering={motionScale ? FadeInUp.delay(600).duration(800) : undefined} style={{ alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => {
                  navigation.navigate('Login');

                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, '', '/login');
                  }
                }}
                style={{
                  backgroundColor: palette.action,
                  paddingHorizontal: 48,
                  paddingVertical: 16,
                  borderRadius: 28,
                  minWidth: 240,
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
              entering={motionScale ? FadeInUp.delay(700).duration(800) : undefined}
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
                      fontFamily: 'Manrope_500Medium',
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
      </PondScrollView>
    </Container>
  );
}
