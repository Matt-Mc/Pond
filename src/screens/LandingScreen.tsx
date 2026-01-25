import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform, Image, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Footer from '../components/Footer';
import Animated, { FadeInDown, FadeInUp, useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import WaveBackground from '../components/WaveBackground';
import { LOGO_IMAGE } from '../constants/assets';
import { ScreenProps } from '../navigation/types';
import { useAuth } from '../lib/AuthContext';
import { useGoogleOneTap } from '../lib/useGoogleOneTap';
import { useToast } from '../lib/ToastContext';

export default function LandingScreen({ navigation }: ScreenProps<'Landing'>) {
  const Container = Platform.OS === 'web' ? View : SafeAreaView;
  const translateY = useSharedValue(0);
  const { user, loading } = useAuth();
  const toast = useToast();

  // Initialize Google One Tap for web (only when not authenticated)
  useGoogleOneTap({
    onError: (error) => {
      console.error('Google One Tap error:', error);
      // Don't show toast for common non-error cases
      if (!error.message.includes('not displayed') && !error.message.includes('skipped')) {
        toast.showError('Google sign-in failed. Please try again.');
      }
    },
    disabled: !!user || loading, // Disable if user is authenticated or still loading
  });

  React.useEffect(() => {
    translateY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 2000, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: translateY.value }],
    };
  });

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header */}
      <View className="absolute top-0 left-0 right-0 z-50 py-6 px-8 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <Image source={LOGO_IMAGE} style={{ width: 32, height: 32 }} resizeMode="contain" />
          <Text className="text-xl font-heading font-bold text-pond-text ml-3">pond.</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('SignIn', { inviteCode: undefined })}
          className="bg-pond-accent px-6 py-2 rounded-full hover:bg-pond-accent-hover transition-colors shadow-soft"
        >
          <Text className="text-white text-sm font-medium">Login</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-6 pt-24 pb-12 items-center">

          {/* Main Hero Card */}
          <View className="w-full bg-pond-surface p-12 md:p-16 rounded-[3rem] shadow-soft-lg border border-pond-sand/60 items-center relative overflow-hidden">

            {/* Animated Logo with Waves */}
            <View className="mb-10 relative z-10">
              <WaveBackground>
                <Animated.View
                  entering={FadeInDown.delay(200).springify()}
                  style={animatedStyle}
                >
                  <Image source={LOGO_IMAGE} style={{ width: 180, height: 180 }} resizeMode="contain" />
                </Animated.View>
              </WaveBackground>
            </View>

            {/* Typography */}
            <Animated.View entering={FadeInDown.delay(400).springify()} className="items-center z-10">
              <Text className="font-heading font-bold text-pond-text text-center text-4xl md:text-5xl leading-tight mb-4">
                Slow down.
              </Text>
              <Text className="font-heading italic text-pond-accent text-center text-4xl md:text-5xl leading-tight mb-8">
                Connect deeply.
              </Text>

              <Text className="text-pond-subtext text-center text-lg md:text-xl font-medium max-w-lg leading-relaxed mb-12">
                A quiet space for your closest friends. No algorithms, no ads, just life at your own pace.
              </Text>
            </Animated.View>

            {/* CTA Button */}
            <Animated.View entering={FadeInUp.delay(600).springify()} className="z-10">
              <Pressable
                onPress={() => navigation.navigate('SignIn', { inviteCode: undefined })}
                style={({ pressed, hovered }: any) => ({
                  backgroundColor: '#3A6B58',
                  borderRadius: 9999,
                  paddingHorizontal: 48,
                  paddingVertical: 20,
                  boxShadow: hovered
                    ? '0 0 40px rgba(58, 107, 88, 0.3)'
                    : '0 0 20px rgba(58, 107, 88, 0.15)',
                  transform: pressed ? 'scale(0.98)' : 'scale(1)',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                })}
              >
                <Text className="text-white text-xl font-semibold tracking-wide">Join the Pond</Text>
              </Pressable>
            </Animated.View>

          </View>

          {/* Minimal Footer Info */}
          <View className="mt-8 flex-row justify-center gap-8 opacity-60 flex-wrap">
            <View className="flex-row items-center">
              <Text className="text-xl mr-2">🕰️</Text>
              <Text className="text-pond-subtext text-sm font-medium">5 Posts Daily</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-xl mr-2">🤝</Text>
              <Text className="text-pond-subtext text-sm font-medium">Real Friends</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-xl mr-2">🍃</Text>
              <Text className="text-pond-subtext text-sm font-medium">Algorithm Free</Text>
            </View>
          </View>

        </View>

        <View className="pb-8">
          <Footer
            onNavigateToPrivacyPolicy={() => navigation.navigate('PrivacyPolicy')}
            onNavigateToTermsOfUse={() => navigation.navigate('TermsOfUse')}
          />
        </View>
      </ScrollView>
    </Container>
  );
}
