import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

interface FooterProps {
  onNavigateToPrivacyPolicy: () => void;
  onNavigateToTermsOfUse: () => void;
}

export default function Footer({ onNavigateToPrivacyPolicy, onNavigateToTermsOfUse }: FooterProps) {
  return (
    <View className="bg-pond-page border-t border-pond-sand/30 py-6 px-4">
      <View className="w-full max-w-6xl mx-auto">
        <View className="flex-row items-center justify-center flex-wrap">
          <TouchableOpacity onPress={onNavigateToPrivacyPolicy} className="mx-3 my-1">
            <Text className="text-pond-subtext text-sm hover:text-pond-accent">Privacy Policy</Text>
          </TouchableOpacity>
          <Text className="text-pond-sand text-sm">•</Text>
          <TouchableOpacity onPress={onNavigateToTermsOfUse} className="mx-3 my-1">
            <Text className="text-pond-subtext text-sm hover:text-pond-accent">Terms of Use</Text>
          </TouchableOpacity>
        </View>
        <Text className="text-pond-subtext text-xs text-center mt-2 opacity-60">
          © 2025 Pond. A slow social media experiment.
        </Text>
      </View>
    </View>
  );
}
