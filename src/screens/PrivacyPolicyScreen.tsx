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
            Last Updated: November 22, 2026
          </Text>
        </View>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">The Short Version</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Your profile picture is public. Photos you attach to a post follow that post’s audience. We don’t sell your data or track you for ads.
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

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Who can see your photos</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Anyone can view your profile picture through its link as soon as you upload it, even before you choose Save Changes. Viewing it doesn’t require signing in. When you save a replacement or remove a saved picture and save the change, Pond tries to delete the previous file. Its link can still work if file removal fails. A picture you upload but never save to your profile can also remain in storage until you delete your account.
          </Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            When you share with “All friends,” you and your current friends can see the post and its photos. This includes friends you add later. When you share with a selected Pond, you and the friends included when you publish can see it. Editing that Pond’s member list later doesn’t change the audience for the old post. If a friendship ends, that person loses access. Pinning keeps the same audience rule. Anyone who saw a photo may have saved a copy or taken a screenshot.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">When you delete a post or it expires</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            You can delete any of your posts, including pinned posts. Deletion removes the post, its comments and reactions, and access to its photos through that post. Pond then tries to remove the attached files. If that step is interrupted or fails, a file can stay in storage and you may still be able to access your upload. Pond has no option to restore a deleted post.
          </Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Unpinned posts become eligible for nightly cleanup 30 days after you publish them. Unpinning uses the original posting date. A separate nightly cleanup removes leftover post photos once more than 30 days have passed since upload and since the last file update, and Pond can no longer find a reference to the file. A recent update, an existing reference, or a failed cleanup can keep a file in storage longer.
          </Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Deleting a post leaves the daily count of posts you made. An earlier comment notification may also remain, with the commenter’s display name and the IDs of the commenter, comment and post.
          </Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">Who We Share Information With</Text>
          <Text className="text-pond-text text-base font-semibold mb-2">Your Connections:</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Friends can see posts and attached photos shared with them, along with comments and reactions on those posts.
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
          <Text className="text-pond-subtext text-base mb-1">• Delete your account anytime</Text>
          <Text className="text-pond-subtext text-base mb-4">• Request a copy of your data by emailing us</Text>

          <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">When you delete your account</Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Use account settings or email us at mccarty.matthew15@gmail.com. Pond removes your uploaded post photos and profile pictures before it finishes deleting your login, profile, posts, comments, reactions, connections and posting history. If deletion is interrupted, retry it in settings. The app also clears drafts on the device you use. Drafts on other devices and copies people have saved can remain.
          </Text>
          <Text className="text-pond-subtext text-base mb-4 leading-6">
            Sign-in and security records remain after account deletion. They can include your account ID, email address and IP address. Your account ID may also remain in the original audience list on someone else’s post.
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
            Unpinned posts become eligible for nightly cleanup after 30 days. Stored photos and sign-in records follow the rules above. No ads, no tracking, no selling data.
          </Text>
      </View>
    </PublicPageShell>
  );
}
