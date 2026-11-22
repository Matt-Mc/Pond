import React from 'react';
import { View, Text } from 'react-native';
import { ScreenProps } from '../navigation/types';
import PublicPageShell from '../components/PublicPageShell';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function TermsOfUseScreen({ navigation }: ScreenProps<'TermsOfUse'>) {
  const { palette } = usePondTheme();

  return (
    <PublicPageShell
      title="Terms of Use"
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
            Last Updated: November 22, 2026
          </Text>
        </View>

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
          <Text className="text-pond-subtext text-base mb-1">• Unpinned posts become eligible for nightly cleanup 30 days after publication</Text>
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

          <Text className="text-pond-text text-base font-semibold mb-2">Who can see your photos</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Anyone can view your profile picture without signing in. You and your current friends can see photos on “All friends” posts, including friends you add later. When you share with a selected Pond, the recipients are set when you publish. They can view that post while they are your friends. Pinning keeps the same audience rule. People who have seen a photo may keep their own copies.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">License to Us:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            By posting, you give Pond permission to store, display, and share your content with its audience, including while it is pinned to your profile. This license ends when the content is deleted.
          </Text>

          <Text className="text-pond-text text-base font-semibold mb-2">Deletion:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            You can delete a post at any time. Its comments, reactions and photos disappear from the post when it is deleted. Pond then tries to remove the photo files. Nightly cleanup also removes expired posts, using the original posting date if you unpin one. A separate cleanup removes leftover photo files once they are unreferenced and more than 30 days have passed since upload and the last file update. This can take longer if cleanup fails. Daily posting counts and earlier comment notifications can remain. Pond has no option to restore a deleted post.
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
          <Text className="text-pond-subtext text-base mb-4">• We're not liable for lost content</Text>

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
            You can delete your account in settings. Pond removes your uploaded photos before it finishes deleting your login, profile, posts, comments, reactions, connections and posting history. Sign-in and security records can retain your account ID, email address and IP address. Your account ID may remain in the audience list on someone else’s post. The app clears drafts on the device you use. Other devices and people who saved your content may still have copies.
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
          <Text className="text-pond-subtext text-base mb-1">✓ Nightly cleanup covers unpinned posts once they are 30 days old</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ We can remove content or ban accounts that break rules</Text>
          <Text className="text-pond-subtext text-base mb-1">✓ This is a hobby project - use at your own risk</Text>
          <Text className="text-pond-subtext text-base mb-4">✓ You own your content, but grant us permission to display it</Text>

          <Text className="text-pond-text text-base font-bold mb-8">That's it! Enjoy Pond responsibly.</Text>
      </View>
    </PublicPageShell>
  );
}
