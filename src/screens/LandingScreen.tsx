import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import Footer from '../components/Footer';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import ScalePressable from '../components/ScalePressable';

interface LandingScreenProps {
  onNavigateToSignIn: () => void;
  onNavigateToPrivacyPolicy: () => void;
  onNavigateToTermsOfUse: () => void;
}

// Updated Logo with Pond Palette (Sage & Terracotta)
const LOGO_SVG = `
<svg width="120" height="120" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <circle cx="100" cy="110" r="65" fill="#3A6B58" opacity="0.1"/>
  <ellipse cx="100" cy="110" rx="60" ry="40" fill="#3A6B58" opacity="0.2"/>
  <ellipse cx="100" cy="110" rx="45" ry="30" fill="#3A6B58" opacity="0.3"/>
  <line x1="40" y1="150" x2="40" y2="80" stroke="#2C5243" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="40" cy="70" rx="4" ry="12" fill="#D48C70"/>
  <line x1="160" y1="150" x2="160" y2="85" stroke="#2C5243" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="160" cy="75" rx="4" ry="12" fill="#D48C70"/>
  <ellipse cx="75" cy="105" rx="15" ry="12" fill="#3A6B58"/>
  <path d="M 25 150 Q 20 120 18 100" fill="none" stroke="#3A6B58" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
  <path d="M 175 150 Q 180 120 182 100" fill="none" stroke="#3A6B58" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
</svg>
`;

export default function LandingScreen({ onNavigateToSignIn, onNavigateToPrivacyPolicy, onNavigateToTermsOfUse }: LandingScreenProps) {
  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header */}
      <View className="py-4 px-6 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <SvgXml xml={LOGO_SVG} width={32} height={32} />
          <Text className="text-xl font-serif font-bold text-pond-text ml-2">pond.</Text>
        </View>
        <TouchableOpacity
          onPress={onNavigateToSignIn}
          className="bg-pond-surface border border-pond-sand px-5 py-2 rounded-full shadow-sm"
        >
          <Text className="text-pond-text text-sm font-medium">Login</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-4xl mx-auto px-6 py-12">
          {/* Hero Section */}
          <View className="flex-col md:flex-row items-center justify-center gap-12 md:gap-24 mb-24 mt-12">
            <Animated.View
              entering={FadeInDown.delay(200).springify()}
              className="opacity-90"
            >
              <SvgXml xml={LOGO_SVG} width={280} height={280} />
            </Animated.View>

            <View className="items-center md:items-start max-w-3xl">
              <Animated.Text
                entering={FadeInDown.delay(400).springify()}
                className="text-9xl md:text-[12rem] font-serif font-bold text-pond-text text-center md:text-left mb-16 leading-relaxed tracking-tight"
              >
                Slow down.<br />
                <br />
                <Text className="italic text-pond-accent">Connect deeply.</Text>
              </Animated.Text>

              <br />

              <Animated.Text
                entering={FadeInDown.delay(600).springify()}
                className="text-5xl md:text-6xl text-pond-subtext text-center md:text-left mb-20 leading-loose font-light"
              >
                A quiet space for your closest friends.<br />
                No algorithms, no ads, just life at your own pace.
              </Animated.Text>

              <br />

              <Animated.View entering={FadeInUp.delay(800).springify()}>
                <ScalePressable
                  onPress={onNavigateToSignIn}
                  className="bg-pond-accent hover:bg-pond-accent-hover px-12 py-6 rounded-full shadow-lg"
                >
                  <Text className="text-white text-2xl font-medium">Join the Pond</Text>
                </ScalePressable>
              </Animated.View>
            </View>
          </View>

          {/* Philosophy Section */}
          <View className="grid md:grid-cols-3 gap-8 mb-20">
            <View className="bg-pond-surface p-6 rounded-3xl shadow-sm border border-pond-sand/50">
              <Text className="text-3xl mb-4">🕰️</Text>
              <Text className="text-xl font-serif font-bold text-pond-text mb-2">5 Posts Daily</Text>
              <Text className="text-pond-subtext leading-relaxed">
                Quality over quantity. Share your best moments, not every moment.
              </Text>
            </View>
            <View className="bg-pond-surface p-6 rounded-3xl shadow-sm border border-pond-sand/50">
              <Text className="text-3xl mb-4">🤝</Text>
              <Text className="text-xl font-serif font-bold text-pond-text mb-2">100 Friends</Text>
              <Text className="text-pond-subtext leading-relaxed">
                Maintain meaningful connections with people you actually know and care about.
              </Text>
            </View>
            <View className="bg-pond-surface p-6 rounded-3xl shadow-sm border border-pond-sand/50">
              <Text className="text-3xl mb-4">🍃</Text>
              <Text className="text-xl font-serif font-bold text-pond-text mb-2">Algorithm Free</Text>
              <Text className="text-pond-subtext leading-relaxed">
                See posts in chronological order. You control your feed, not a machine.
              </Text>
            </View>
          </View>

          {/* Privacy Note */}
          <View className="border-t border-pond-sand pt-10 pb-6 text-center">
            <Text className="text-pond-subtext text-sm text-center">
              Simple. Private. Honest.
            </Text>
          </View>
        </View>
      </ScrollView>

      <Footer
        onNavigateToPrivacyPolicy={onNavigateToPrivacyPolicy}
        onNavigateToTermsOfUse={onNavigateToTermsOfUse}
      />
    </Container>
  );
}
