import React from 'react';
import { View, Text } from 'react-native';
import { Pressable } from '../../components/ui/pressable';

interface FooterProps {
  onNavigateToPrivacyPolicy?: () => void;
  onNavigateToTermsOfUse?: () => void;
}

export default function Footer({ onNavigateToPrivacyPolicy, onNavigateToTermsOfUse }: FooterProps) {
  return (
    <View className="bg-pond-page border-t border-pond-sand/30 py-6 px-4">
      <View className="w-full max-w-6xl mx-auto">
        <View className="flex-row items-center justify-center flex-wrap">
          <Pressable onPress={onNavigateToPrivacyPolicy} className="mx-3 my-1">
            <Text className="text-pond-subtext text-sm hover:text-pond-accent font-body">Privacy Policy</Text>
          </Pressable>
          <Text className="text-pond-sand text-sm">•</Text>
          <Pressable onPress={onNavigateToTermsOfUse} className="mx-3 my-1">
            <Text className="text-pond-subtext text-sm hover:text-pond-accent font-body">Terms of Use</Text>
          </Pressable>
        </View>
          <Text className="text-pond-subtext text-xs text-center mt-2 opacity-60 font-body">
            © 2025 Pond. A slow social media experiment.
          </Text>
      </View>
    </View>
  );
}
