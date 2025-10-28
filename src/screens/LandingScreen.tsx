import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

interface LandingScreenProps {
  onNavigateToSignIn: () => void;
}

const LOGO_SVG = `
<svg width="120" height="120" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <circle cx="100" cy="110" r="65" fill="#4A9FCC" opacity="0.3"/>
  <ellipse cx="100" cy="110" rx="60" ry="40" fill="#5DADE2"/>
  <ellipse cx="100" cy="110" rx="45" ry="30" fill="#85C1E9" opacity="0.5"/>
  <ellipse cx="100" cy="110" rx="30" ry="20" fill="#AED6F1" opacity="0.5"/>
  <line x1="40" y1="150" x2="40" y2="80" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="40" cy="70" rx="4" ry="12" fill="#6D4C41"/>
  <line x1="160" y1="150" x2="160" y2="85" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="160" cy="75" rx="4" ry="12" fill="#6D4C41"/>
  <ellipse cx="75" cy="105" rx="15" ry="12" fill="#43A047"/>
  <path d="M 75 105 L 80 105 L 80 110" fill="none" stroke="#2E7D32" stroke-width="1.5"/>
  <ellipse cx="125" cy="115" rx="14" ry="11" fill="#43A047"/>
  <path d="M 125 115 L 130 115 L 130 120" fill="none" stroke="#2E7D32" stroke-width="1.5"/>
  <circle cx="125" cy="112" r="3" fill="#FFE082"/>
  <circle cx="122" cy="110" r="2.5" fill="#FFF9C4"/>
  <circle cx="128" cy="110" r="2.5" fill="#FFF9C4"/>
  <circle cx="125" cy="108" r="2.5" fill="#FFF9C4"/>
  <path d="M 25 150 Q 20 120 18 100" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 28 150 Q 25 125 25 105" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 32 150 Q 30 130 28 110" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 175 150 Q 180 120 182 100" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 172 150 Q 175 125 175 105" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 168 150 Q 170 130 172 110" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 85 155 Q 87 145 88 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 90 155 Q 92 145 93 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 110 155 Q 108 145 107 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 115 155 Q 113 145 112 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
</svg>
`;

export default function LandingScreen({ onNavigateToSignIn }: LandingScreenProps) {
  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      {/* Header with login button */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <SvgXml xml={LOGO_SVG} width={40} height={40} />
            <Text className="text-2xl font-bold text-white ml-2">pond.</Text>
          </View>
          <TouchableOpacity
            onPress={onNavigateToSignIn}
            className="bg-teal-600 border border-teal-600 px-4 py-2"
          >
            <Text className="text-white text-sm font-semibold">Login</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView className="flex-1">
        {/* Development Notice */}
        <View className="bg-teal-900/30 border-b border-teal-600/50 py-3 px-4">
          <Text className="text-teal-300 text-sm text-center">
            ⚠️ pond. is in active development • Expect rapid changes and iteration to the platform
          </Text>
        </View>

        <View className="w-full max-w-4xl mx-auto px-4 py-12">
          {/* Hero Section */}
          <View className="items-center mb-16">
            <SvgXml xml={LOGO_SVG} width={120} height={120} />
            <Text className="text-5xl font-bold text-white mt-6 mb-4">
              Welcome to pond.
            </Text>
            <Text className="text-xl text-slate-300 text-center max-w-2xl">
              A slow social media platform designed for meaningful connections
            </Text>
          </View>

          {/* About Section */}
          <View className="mb-12">
            <Text className="text-3xl font-bold text-white mb-6">
              What is Slow Social Media?
            </Text>
            <Text className="text-slate-300 text-base leading-relaxed mb-4">
              In a world of endless scrolling and instant gratification, pond. takes a different approach.
              We believe social media should foster genuine connections, not addiction.
            </Text>
            <Text className="text-slate-300 text-base leading-relaxed">
              pond. is built on the principles of slow social media—encouraging thoughtful posts,
              meaningful interactions, and a healthier relationship with technology.
            </Text>
          </View>

          {/* Features Section */}
          <View className="mb-12">
            <Text className="text-3xl font-bold text-white mb-6">
              Features
            </Text>

            <View className="mb-6">
              <View className="flex-row items-start mb-3">
                <Text className="text-teal-400 text-2xl mr-3">🤝</Text>
                <View className="flex-1">
                  <Text className="text-white text-lg font-semibold mb-2">
                    Friends-Only Feed
                  </Text>
                  <Text className="text-slate-300 text-base">
                    Your feed only shows posts from your friends. No algorithms, no ads,
                    just the people you care about.
                  </Text>
                </View>
              </View>
            </View>

            <View className="mb-6">
              <View className="flex-row items-start mb-3">
                <Text className="text-teal-400 text-2xl mr-3">💭</Text>
                <View className="flex-1">
                  <Text className="text-white text-lg font-semibold mb-2">
                    Thoughtful Sharing
                  </Text>
                  <Text className="text-slate-300 text-base">
                    Share your thoughts, photos, and moments with friends. Take your time—
                    this is slow social media.
                  </Text>
                </View>
              </View>
            </View>

            <View className="mb-6">
              <View className="flex-row items-start mb-3">
                <Text className="text-teal-400 text-2xl mr-3">🎨</Text>
                <View className="flex-1">
                  <Text className="text-white text-lg font-semibold mb-2">
                    Rich Reactions
                  </Text>
                  <Text className="text-slate-300 text-base">
                    Express yourself with emoji reactions. More nuanced than a simple like,
                    less demanding than a comment.
                  </Text>
                </View>
              </View>
            </View>

            <View className="mb-6">
              <View className="flex-row items-start mb-3">
                <Text className="text-teal-400 text-2xl mr-3">🔒</Text>
                <View className="flex-1">
                  <Text className="text-white text-lg font-semibold mb-2">
                    Privacy First
                  </Text>
                  <Text className="text-slate-300 text-base">
                    Your posts are only visible to your friends. No public profiles,
                    no strangers in your space.
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Philosophy Section */}
          <View className="mb-12">
            <Text className="text-3xl font-bold text-white mb-6">
              Our Philosophy
            </Text>
            <Text className="text-slate-300 text-base leading-relaxed mb-4">
              pond. is inspired by the{' '}
              <Text className="text-teal-400">slow social media movement</Text>.
              We believe social media should enhance your life, not consume it.
            </Text>
            <Text className="text-slate-300 text-base leading-relaxed">
              There are no infinite feeds, no pressure to post constantly, and no metrics
              designed to keep you scrolling. Just a peaceful pond where you can connect
              with friends at your own pace.
            </Text>
          </View>

          {/* Privacy Section */}
          <View className="mb-12 border border-teal-600 bg-teal-950/20 p-6">
            <View className="flex-row items-center mb-4">
              <Text className="text-3xl mr-3">🔐</Text>
              <Text className="text-3xl font-bold text-white">
                Your Data, Your Control
              </Text>
            </View>
            <Text className="text-slate-300 text-base leading-relaxed mb-4">
              <Text className="text-teal-400 font-semibold">We do not collect or sell your data.</Text>
              {' '}pond. is built with privacy at its core. Your information is yours alone.
            </Text>
            <View className="mb-3">
              <View className="flex-row items-start mb-2">
                <Text className="text-teal-400 mr-2">•</Text>
                <Text className="text-slate-300 text-base flex-1">
                  <Text className="font-semibold">No tracking or analytics</Text> - We don't monitor your behavior or sell your data to advertisers
                </Text>
              </View>
              <View className="flex-row items-start mb-2">
                <Text className="text-teal-400 mr-2">•</Text>
                <Text className="text-slate-300 text-base flex-1">
                  <Text className="font-semibold">Full data control</Text> - You own your posts, photos, and information
                </Text>
              </View>
              <View className="flex-row items-start">
                <Text className="text-teal-400 mr-2">•</Text>
                <Text className="text-slate-300 text-base flex-1">
                  <Text className="font-semibold">Delete anytime</Text> - You can permanently delete your account and all associated data whenever you want
                </Text>
              </View>
            </View>
          </View>

          {/* CTA Section */}
          <View className="items-center py-12 border-t border-slate-700">
            <Text className="text-2xl font-bold text-white mb-4">
              Ready to slow down?
            </Text>
            <TouchableOpacity
              onPress={onNavigateToSignIn}
              className="bg-teal-600 border border-teal-600 px-8 py-4"
            >
              <Text className="text-white text-lg font-semibold">Get Started</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </Container>
  );
}
