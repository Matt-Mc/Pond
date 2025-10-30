import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform, Linking } from 'react-native';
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

  const handleBetaSignup = () => {
    Linking.openURL('https://forms.gle/j2mV5iw1ZcanvPRt8');
  };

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
        <View className="bg-teal-900/30 border-b border-teal-600/50 py-2 px-4">
          <Text className="text-teal-300 text-xs text-center">
            ⚠️ pond. is in active development • Expect rapid changes and iteration
          </Text>
        </View>

        <View className="w-full max-w-6xl mx-auto px-4 py-6">
          {/* Hero Section */}
          <View className="items-center mb-8">
            <SvgXml xml={LOGO_SVG} width={80} height={80} />
            <Text className="text-4xl font-bold text-white mt-3 mb-2">
              Welcome to pond.
            </Text>
            <Text className="text-base text-slate-300 text-center max-w-xl mb-2">
              Slow social media for meaningful connections. Share up to 5 posts daily with up to 100 friends. No algorithms, no ads, no endless scrolling.
            </Text>
          </View>

          {/* Features Grid */}
          <View className="mb-6">
            <Text className="text-2xl font-bold text-white mb-4 text-center">
              What You Can Do
            </Text>

            {/* Row 1 */}
            <View className="flex-row flex-wrap justify-between mb-4">
              <View className="w-full md:w-[48%] mb-4">
                <View className="flex-row items-start">
                  <Text className="text-teal-400 text-xl mr-2">🤝</Text>
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold mb-1">
                      Friends-Only Network (Max 100)
                    </Text>
                    <Text className="text-slate-300 text-sm">
                      Connect with up to 100 friends. Your feed shows only their posts—no strangers, no algorithms.
                    </Text>
                  </View>
                </View>
              </View>

              <View className="w-full md:w-[48%] mb-4">
                <View className="flex-row items-start">
                  <Text className="text-teal-400 text-xl mr-2">📝</Text>
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold mb-1">
                      Thoughtful Posting (5 per day)
                    </Text>
                    <Text className="text-slate-300 text-sm">
                      Share text and up to 5 images per post. Daily limit encourages quality over quantity.
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Row 2 */}
            <View className="flex-row flex-wrap justify-between mb-4">
              <View className="w-full md:w-[48%] mb-4">
                <View className="flex-row items-start">
                  <Text className="text-teal-400 text-xl mr-2">🎨</Text>
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold mb-1">
                      Emoji Reactions
                    </Text>
                    <Text className="text-slate-300 text-sm">
                      React to posts with any emoji. More expressive than likes, less demanding than comments.
                    </Text>
                  </View>
                </View>
              </View>

              <View className="w-full md:w-[48%] mb-4">
                <View className="flex-row items-start">
                  <Text className="text-teal-400 text-xl mr-2">⏰</Text>
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold mb-1">
                      Time-Based Browsing
                    </Text>
                    <Text className="text-slate-300 text-sm">
                      Browse posts from today, yesterday, this week, month, or all time. You control the pace.
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Row 3 */}
            <View className="flex-row flex-wrap justify-between">
              <View className="w-full md:w-[48%] mb-4">
                <View className="flex-row items-start">
                  <Text className="text-teal-400 text-xl mr-2">🔒</Text>
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold mb-1">
                      Privacy First
                    </Text>
                    <Text className="text-slate-300 text-sm">
                      Posts visible only to friends. No public profiles, no tracking, no data selling.
                    </Text>
                  </View>
                </View>
              </View>

              <View className="w-full md:w-[48%] mb-4">
                <View className="flex-row items-start">
                  <Text className="text-teal-400 text-xl mr-2">🔍</Text>
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold mb-1">
                      Search & Connect
                    </Text>
                    <Text className="text-slate-300 text-sm">
                      Find friends, send requests, and build your close network. Quality connections matter.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Compact Philosophy + Privacy */}
          <View className="bg-slate-800/50 border border-slate-700 p-4 mb-6">
            <Text className="text-lg font-bold text-white mb-2 text-center">
              A Different Approach to Social Media
            </Text>
            <Text className="text-slate-300 text-sm text-center mb-3">
              pond. is inspired by the <Text className="text-teal-400 font-semibold">slow social media movement</Text>.
              We believe social media should enhance your life, not consume it. No infinite feeds, no pressure to post constantly,
              no metrics designed to keep you scrolling. Just a peaceful pond where you connect with friends at your own pace.
            </Text>
            <View className="flex-row items-center justify-center flex-wrap">
              <Text className="text-teal-400 text-xs mr-3">✓ No tracking</Text>
              <Text className="text-teal-400 text-xs mr-3">✓ No ads</Text>
              <Text className="text-teal-400 text-xs mr-3">✓ Your data stays yours</Text>
              <Text className="text-teal-400 text-xs">✓ Delete anytime</Text>
            </View>
          </View>

          {/* CTA Section */}
          <View className="items-center py-6">
            <Text className="text-xl font-bold text-white mb-3">
              Ready to slow down?
            </Text>
            <View className="flex-row gap-3 flex-wrap justify-center">
              <TouchableOpacity
                onPress={handleBetaSignup}
                className="bg-teal-600 border border-teal-600 px-6 py-3"
              >
                <Text className="text-white text-base font-semibold">Join Beta</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onNavigateToSignIn}
                className="bg-transparent border border-teal-600 px-6 py-3"
              >
                <Text className="text-teal-400 text-base font-semibold">Login</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </Container>
  );
}
