import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenProps } from '../navigation/types';

export default function TermsOfUseScreen({ navigation }: ScreenProps<'TermsOfUse'>) {
  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <View className="flex-row items-center">
          <TouchableOpacity onPress={() => navigation.goBack()} className="mr-3">
            <Text className="text-pond-accent text-base">← Back</Text>
          </TouchableOpacity>
          <Text className="text-xl font-heading font-bold text-pond-text">Terms of Use</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-4 py-6">
        <View className="max-w-4xl mx-auto">
          <Text className="text-pond-text text-3xl font-heading font-bold mb-6">Pond Terms of Use</Text>
          <Text className="text-pond-subtext text-sm mb-4">Last Updated: October 31, 2025</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Welcome to Pond</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            These Terms explain the rules for using Pond. By creating an account, you agree to these Terms. If you don't agree, please don't use Pond.
          </Text>
          <Text className="text-pond-text text-base font-semibold mb-4">Important:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Pond is a hobby project provided free of charge, as-is. We do our best, but we can't guarantee it'll always work perfectly or be available forever.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">How Pond Works</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">Slow Social Media:</Text>
          <Text className="text-pond-subtext text-base mb-1">• You can post up to 5 times per day (per account)</Text>
          <Text className="text-pond-subtext text-base mb-1">• All posts automatically delete after 30 days</Text>
          <Text className="text-pond-subtext text-base mb-1">• Feeds are chronological - no algorithms</Text>
          <Text className="text-pond-subtext text-base mb-4">• Connections are mutual - you both need to accept</Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Account Rules:</Text>
          <Text className="text-pond-subtext text-base mb-1">• You must be at least 13 years old</Text>
          <Text className="text-pond-subtext text-base mb-1">• One account per person</Text>
          <Text className="text-pond-subtext text-base mb-1">• Keep your login credentials secure</Text>
          <Text className="text-pond-subtext text-base mb-4">• Provide accurate information</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">What You Can Post</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">You're responsible for everything you post. You can share:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Your thoughts, photos, and experiences</Text>
          <Text className="text-pond-subtext text-base mb-1">• Content you have the right to share</Text>
          <Text className="text-pond-subtext text-base mb-4">• Things that follow our community guidelines</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">What You Can't Post</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">Don't post content that:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Is illegal, harmful, or promotes violence</Text>
          <Text className="text-pond-subtext text-base mb-1">• Harasses, bullies, or threatens others</Text>
          <Text className="text-pond-subtext text-base mb-1">• Contains spam or scams</Text>
          <Text className="text-pond-subtext text-base mb-1">• Infringes on someone else's rights (copyright, trademarks, privacy)</Text>
          <Text className="text-pond-subtext text-base mb-1">• Is sexually explicit or involves minors inappropriately</Text>
          <Text className="text-pond-subtext text-base mb-4">• Impersonates others</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Your Content</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">Ownership:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">You own what you post.</Text>

          <Text className="text-pond-text text-base font-semibold mb-2">License to Us:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            By posting, you give Pond permission to store, display, and share your content with your connections until it auto-deletes (30 days). This license ends when the content is deleted.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Deletion:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Remember - posts automatically delete after 30 days and cannot be recovered. Download anything important before it's gone!
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Our Rights</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">We can:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Remove content that violates these Terms</Text>
          <Text className="text-pond-subtext text-base mb-1">• Suspend or terminate accounts that break the rules</Text>
          <Text className="text-pond-subtext text-base mb-1">• Modify or discontinue Pond at any time (it's a hobby project!)</Text>
          <Text className="text-pond-subtext text-base mb-4">• Change these Terms (we'll notify you)</Text>

          <Text className="text-pond-subtext text-base mb-4 leading-6">
            We'll try to be fair and give warnings when possible, but we reserve the right to act immediately for serious violations.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Platform Limits</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">To keep Pond "slow" and thoughtful:</Text>
          <Text className="text-pond-subtext text-base mb-1">• 5 posts per day maximum</Text>
          <Text className="text-pond-subtext text-base mb-1">• Connection limits may apply</Text>
          <Text className="text-pond-subtext text-base mb-4">• We may implement rate limits on other actions</Text>

          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Attempting to bypass these limits may result in account suspension.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Disclaimers</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">AS-IS Service:</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">Pond is provided "as-is" without warranties. We're running this as a hobby project, so:</Text>
          <Text className="text-pond-subtext text-base mb-1">• The service may have bugs or downtime</Text>
          <Text className="text-pond-subtext text-base mb-1">• Features may change or be removed</Text>
          <Text className="text-pond-subtext text-base mb-1">• We might shut down if it becomes unsustainable</Text>
          <Text className="text-pond-subtext text-base mb-4">• We're not liable for lost content (remember: 30-day auto-delete!)</Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Limitation of Liability:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            To the maximum extent permitted by law, we're not liable for any damages arising from your use of Pond. Use at your own risk.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Things That Could Get You Banned</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">Serious violations = immediate ban:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Posting illegal content</Text>
          <Text className="text-pond-subtext text-base mb-1">• Harassment or abuse</Text>
          <Text className="text-pond-subtext text-base mb-1">• Creating multiple accounts to evade limits</Text>
          <Text className="text-pond-subtext text-base mb-1">• Attempting to hack or break the platform</Text>
          <Text className="text-pond-subtext text-base mb-4">• Spamming or commercial use without permission</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Privacy</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Your privacy is important. See our Privacy Policy for how we handle your data.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Intellectual Property</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">Our Stuff:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Pond's name, logo, design, and code are ours (or our licensors'). You can't use them without permission.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Your Stuff:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            You keep ownership of your content. We don't claim it.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Termination</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">You can leave anytime:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Delete your account in settings. All your data will be removed.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">We can terminate accounts:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            For violations of these Terms or if we decide to shut down Pond.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Changes to These Terms</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            We may update these Terms. If we make significant changes, we'll notify you via email or the app. Continued use means you accept the changes.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Governing Law</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            These Terms are governed by the laws of Canada and the Province of Ontario. Any disputes will be resolved in the courts of Ontario.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Contact</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Questions? Concerns? Contact us at: mccarty.matthew15@gmail.com
          </Text>

          <View className="border-t border-pond-sand/30 my-6" />

          <Text className="text-pond-text text-xl font-bold mb-4">Quick Summary</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ Be respectful and follow the law</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ You can post 5 times per day</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ Posts auto-delete after 30 days</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ We can remove content or ban accounts that break rules</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ This is a hobby project - use at your own risk</Text>
          <Text className="text-pond-subtext text-base mb-4">✓ You own your content, but grant us permission to display it</Text>

          <Text className="text-pond-text text-base font-bold mb-8">That's it! Enjoy Pond responsibly.</Text>
        </View>
      </ScrollView>
    </Container>
  );
}
