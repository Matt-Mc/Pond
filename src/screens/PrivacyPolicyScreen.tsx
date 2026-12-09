import React from 'react';
import { ScreenProps } from '../navigation/types';
import { LegalDocument, type LegalBlock } from '../components/PublicPageShell';

const BLOCKS: LegalBlock[] = [
  { h: 'The Short Version', p: ['Your profile picture is public. Photos you attach to a post follow that post’s audience. We don’t sell your data or track you for ads.'] },
  { h: 'What Information We Collect', sub: 'When you create an account:', list: ['• Email address (for login)', '• Username', '• Profile picture (optional)', '• Bio (optional)'] },
  { sub: 'When you use Pond:', list: ['• Posts, comments, and reactions you create', '• Your connections (friend list)', '• Basic technical info (device type, IP address, error logs)'] },
  { sub: "What we DON'T collect:", list: ['• Your contacts or address book', '• Your location', '• Tracking data for advertising', '• Browsing history outside Pond'] },
  { h: 'How We Use Your Information', p: ['We use your information to:'], list: ['• Provide the Pond service', "• Show you a chronological feed of your connections' posts", '• Enable you to post and interact with others', '• Keep the platform secure', '• Send you important service updates (rarely)'] },
  { p: ['We will never:'], list: ['• Sell your data', '• Use it for advertising', '• Track you across other websites', '• Share it except as described below'] },
  { h: 'Who can see your photos', p: [
    'Anyone can view your profile picture through its link as soon as you upload it, even before you choose Save Changes. Viewing it doesn’t require signing in. When you save a replacement or remove a saved picture and save the change, Pond tries to delete the previous file. Its link can still work if file removal fails. A picture you upload but never save to your profile can also remain in storage until you delete your account.',
    'When you share with “All friends,” you and your current friends can see the post and its photos. This includes friends you add later. When you share with a selected Pond, you and the friends included when you publish can see it. Editing that Pond’s member list later doesn’t change the audience for the old post. If a friendship ends, that person loses access. Pinning keeps the same audience rule. Anyone who saw a photo may have saved a copy or taken a screenshot.',
  ] },
  { h: 'When you delete a post or it expires', p: [
    'You can delete any of your posts, including pinned posts. Deletion removes the post, its comments and reactions, and access to its photos through that post. Pond then tries to remove the attached files. If that step is interrupted or fails, a file can stay in storage and you may still be able to access your upload. Pond has no option to restore a deleted post.',
    'Unpinned posts become eligible for nightly cleanup 30 days after you publish them. Unpinning uses the original posting date. A separate nightly cleanup removes leftover post photos once more than 30 days have passed since upload and since the last file update, and Pond can no longer find a reference to the file. A recent update, an existing reference, or a failed cleanup can keep a file in storage longer.',
    'Deleting a post leaves the daily count of posts you made. An earlier comment notification may also remain, with the commenter’s display name and the IDs of the commenter, comment and post.',
  ] },
  { h: 'Who We Share Information With', sub: 'Your Connections:', p: ['Friends can see posts and attached photos shared with them, along with comments and reactions on those posts.'] },
  { sub: 'Supabase:', p: ['We use Supabase as our backend provider to host and store data. They process data on our behalf and are required to protect it. Learn more at supabase.com/privacy.'] },
  { sub: 'Legal Requirements:', p: ["We may disclose information if required by law or to protect our rights and users' safety.", 'We do not share your information with advertisers or data brokers.'] },
  { h: 'Your Rights', p: ['You can:'], list: ['• Update your profile information anytime', '• Delete your account anytime', '• Request a copy of your data by emailing us'] },
  { h: 'When you delete your account', p: [
    'Use account settings or email us at mccarty.matthew15@gmail.com. Pond removes your uploaded post photos and profile pictures before it finishes deleting your login, profile, posts, comments, reactions, connections and posting history. If deletion is interrupted, retry it in settings. The app also clears drafts on the device you use. Drafts on other devices and copies people have saved can remain.',
    'Sign-in and security records remain after account deletion. They can include your account ID, email address and IP address. Your account ID may also remain in the original audience list on someone else’s post.',
  ] },
  { h: 'Data Security', p: ['We use encryption and security best practices to protect your information. However, no system is 100% secure. Keep your password safe!'] },
  { h: "Children's Privacy", p: ["Pond is not for users under 13. If we discover a child is using the service, we'll delete their account."] },
  { h: 'International Users', p: ["Pond is based in Canada. If you're outside Canada, your data may be transferred and stored in Canada where our servers and service providers operate."] },
  { h: 'Changes to This Policy', p: ["If we make changes, we'll notify you through the app or via email. Continued use after changes means you accept the updated policy."] },
  { h: 'Questions?', p: ['Contact us at: mccarty.matthew15@gmail.com', "This is a hobby project run by real people who care about privacy. We're here to help if you have concerns."] },
  { divider: true, sub: 'Bottom Line:', p: ['Unpinned posts become eligible for nightly cleanup after 30 days. Stored photos and sign-in records follow the rules above. No ads, no tracking, no selling data.'] },
];

export default function PrivacyPolicyScreen({ navigation }: ScreenProps<'PrivacyPolicy'>) {
  return <LegalDocument title="Privacy Policy" updated="November 22, 2026" blocks={BLOCKS} onBack={() => navigation.goBack()} />;
}
