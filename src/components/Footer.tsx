import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

interface FooterProps {
  onNavigateToPrivacyPolicy: () => void;
  onNavigateToTermsOfUse: () => void;
}

export default function Footer({ onNavigateToPrivacyPolicy, onNavigateToTermsOfUse }: FooterProps) {
  return (
    <View className="bg-slate-800 border-t border-slate-700 py-4 px-4">
      <View className="w-full max-w-6xl mx-auto">
        <View className="flex-row items-center justify-center flex-wrap">
          <TouchableOpacity onPress={onNavigateToPrivacyPolicy} className="mx-3 my-1">
            <Text className="text-slate-400 text-sm hover:text-teal-400">Privacy Policy</Text>
          </TouchableOpacity>
          <Text className="text-slate-600 text-sm">•</Text>
          <TouchableOpacity onPress={onNavigateToTermsOfUse} className="mx-3 my-1">
            <Text className="text-slate-400 text-sm hover:text-teal-400">Terms of Use</Text>
          </TouchableOpacity>
        </View>
        <Text className="text-slate-500 text-xs text-center mt-2">
          © 2025 Pond. A slow social media experiment.
        </Text>
      </View>
    </View>
  );
}
