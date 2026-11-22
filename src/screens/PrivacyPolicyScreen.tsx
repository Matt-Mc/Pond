import React from 'react';
import { View, Text } from 'react-native';
import { ScreenProps } from '../navigation/types';
import PublicPageShell from '../components/PublicPageShell';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function PrivacyPolicyScreen({ navigation }: ScreenProps<'PrivacyPolicy'>) {
  const { palette } = usePondTheme();

  return (
    <PublicPageShell
      title="Privacy Policy"
      onBack={() => navigation.goBack()}
    >
      <View>
        <View
          style={{
            alignSelf: 'flex-start',
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 6,
            marginBottom: 8,
          }}
        >
          <Text style={{ color: palette.textSoft, fontSize: 12, fontWeight: '600' }}>
            Last Updated: November 21, 2026
          </Text>
        </View>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">The Short Version</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Pond is a hobby project built on respect for your privacy. We collect only what's needed to run the app, we don't sell your data, we don't track you for ads, and your posts automatically delete after 30 days unless you pin them.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">What Information We Collect</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">When you create an account:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Email address (for login)</Text>
          <Text className="text-pond-subtext text-base mb-1">• Username</Text>
          <Text className="text-pond-subtext text-base mb-1">• Profile picture (optional)</Text>
          <Text className="text-pond-subtext text-base mb-4">• Bio (optional)</Text>

          <Text className="text-pond-text text-base font-semibold mb-2">When you use Pond:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Posts, comments, and reactions you create</Text>
          <Text className="text-pond-subtext text-base mb-1">• Your connections (friend list)</Text>
          <Text className="text-pond-subtext text-base mb-4">• Basic technical info (device type, IP address, error logs)</Text>

          <Text className="text-pond-text text-base font-semibold mb-2">What we DON'T collect:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Your contacts or address book</Text>
          <Text className="text-pond-subtext text-base mb-1">• Your location</Text>
          <Text className="text-pond-subtext text-base mb-1">• Tracking data for advertising</Text>
          <Text className="text-pond-subtext text-base mb-4">• Browsing history outside Pond</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">How We Use Your Information</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">We use your information to:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Provide the Pond service</Text>
          <Text className="text-pond-subtext text-base mb-1">• Show you a chronological feed of your connections' posts</Text>
          <Text className="text-pond-subtext text-base mb-1">• Enable you to post and interact with others</Text>
          <Text className="text-pond-subtext text-base mb-1">• Keep the platform secure</Text>
          <Text className="text-pond-subtext text-base mb-4">• Send you important service updates (rarely)</Text>

          <Text className="text-pond-subtext text-base mb-2 leading-6">We will never:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Sell your data</Text>
          <Text className="text-pond-subtext text-base mb-1">• Use it for advertising</Text>
          <Text className="text-pond-subtext text-base mb-1">• Track you across other websites</Text>
          <Text className="text-pond-subtext text-base mb-4">• Share it except as described below</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">30-Day Auto-Deletion</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Pond deletes unpinned posts during the nightly cleanup once they are 30 days old. Pinning keeps a post and its photos on your profile for the same audience. You can delete it at any time. If you unpin it, the 30 days count from the original posting date. Once deleted, posts cannot be recovered. We don't keep backups of deleted posts.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Who We Share Information With</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">Your Connections:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            They can see your profile, posts, comments, and reactions.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Supabase:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            We use Supabase as our backend provider to host and store data. They process data on our behalf and are required to protect it. Learn more at supabase.com/privacy.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Legal Requirements:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            We may disclose information if required by law or to protect our rights and users' safety.
          </Text>

          <Text className="text-pond-subtext text-base mb-4 leading-6">
            We do not share your information with advertisers or data brokers.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Your Rights</Text>
          <Text className="text-pond-subtext text-base mb-2 leading-6">You can:</Text>
          <Text className="text-pond-subtext text-base mb-1">• Update your profile information anytime</Text>
          <Text className="text-pond-subtext text-base mb-1">• Delete your account (and all your data) anytime</Text>
          <Text className="text-pond-subtext text-base mb-4">• Request a copy of your data by emailing us</Text>

          <Text className="text-pond-subtext text-base mb-4 leading-6">
            To delete your account, use the account settings or email us at mccarty.matthew15@gmail.com.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Data Security</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            We use encryption and security best practices to protect your information. However, no system is 100% secure. Keep your password safe!
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Children's Privacy</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Pond is not for users under 13. If we discover a child is using the service, we'll delete their account.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">International Users</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Pond is based in Canada. If you're outside Canada, your data may be transferred and stored in Canada where our servers and service providers operate.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Changes to This Policy</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            If we make changes, we'll notify you through the app or via email. Continued use after changes means you accept the updated policy.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Questions?</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Contact us at: mccarty.matthew15@gmail.com
          </Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            This is a hobby project run by real people who care about privacy. We're here to help if you have concerns.
          </Text>

          <View className="border-t border-pond-sand/30 my-6" />

          <Text className="text-pond-text text-base font-bold mb-4">Bottom Line:</Text>
          <Text className="text-pond-subtext text-base mb-8 leading-6">
            We collect what we need to run Pond, protect your privacy, and automatically delete unpinned posts after 30 days. No ads, no tracking, no selling data.
          </Text>
      </View>
    </PublicPageShell>
  );
}
