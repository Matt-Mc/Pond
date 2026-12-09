import React from 'react';
import { ScreenProps } from '../navigation/types';
import { LegalDocument, type LegalBlock } from '../components/PublicPageShell';

const BLOCKS: LegalBlock[] = [
  { h: 'Welcome to Pond', p: ["These Terms explain the rules for using Pond. By creating an account, you agree to these Terms. If you don't agree, please don't use Pond."], sub: 'Important:' },
  { p: ["Pond is a hobby project provided free of charge, as-is. We do our best, but we can't guarantee it'll always work perfectly or be available forever."] },
  { h: 'How Pond Works', sub: 'Slow Social Media:', list: ['• You can post up to 5 times per day (per account)', '• Unpinned posts become eligible for nightly cleanup 30 days after publication', '• Feeds are chronological - no algorithms', '• Connections are mutual - you both need to accept'] },
  { sub: 'Account Rules:', list: ['• You must be at least 13 years old', '• One account per person', '• Keep your login credentials secure', '• Provide accurate information'] },
  { h: 'What You Can Post', p: ["You're responsible for everything you post. You can share:"], list: ['• Your thoughts, photos, and experiences', '• Content you have the right to share', '• Things that follow our community guidelines'] },
  { h: "What You Can't Post", p: ["Don't post content that:"], list: ['• Is illegal, harmful, or promotes violence', '• Harasses, bullies, or threatens others', '• Contains spam or scams', "• Infringes on someone else's rights (copyright, trademarks, privacy)", '• Is sexually explicit or involves minors inappropriately', '• Impersonates others'] },
  { h: 'Your Content', sub: 'Ownership:', p: ['You own what you post.'] },
  { sub: 'Who can see your photos', p: ['Anyone can view your profile picture without signing in. You and your current friends can see photos on “All friends” posts, including friends you add later. When you share with a selected Pond, the recipients are set when you publish. They can view that post while they are your friends. Pinning keeps the same audience rule. People who have seen a photo may keep their own copies.'] },
  { sub: 'License to Us:', p: ['By posting, you give Pond permission to store, display, and share your content with its audience, including while it is pinned to your profile. This license ends when the content is deleted.'] },
  { sub: 'Deletion:', p: ['You can delete a post at any time. Its comments, reactions and photos disappear from the post when it is deleted. Pond then tries to remove the photo files. Nightly cleanup also removes expired posts, using the original posting date if you unpin one. A separate cleanup removes leftover photo files once they are unreferenced and more than 30 days have passed since upload and the last file update. This can take longer if cleanup fails. Daily posting counts and earlier comment notifications can remain. Pond has no option to restore a deleted post.'] },
  { h: 'Our Rights', p: ['We can:'], list: ['• Remove content that violates these Terms', '• Suspend or terminate accounts that break the rules', "• Modify or discontinue Pond at any time (it's a hobby project!)", "• Change these Terms (we'll notify you)"] },
  { p: ["We'll try to be fair and give warnings when possible, but we reserve the right to act immediately for serious violations."] },
  { h: 'Platform Limits', p: ['To keep Pond "slow" and thoughtful:'], list: ['• 5 posts per day maximum', '• Connection limits may apply', '• We may implement rate limits on other actions'] },
  { p: ['Attempting to bypass these limits may result in account suspension.'] },
  { h: 'Disclaimers', sub: 'AS-IS Service:', p: ['Pond is provided "as-is" without warranties. We\'re running this as a hobby project, so:'], list: ['• The service may have bugs or downtime', '• Features may change or be removed', '• We might shut down if it becomes unsustainable', "• We're not liable for lost content"] },
  { sub: 'Limitation of Liability:', p: ["To the maximum extent permitted by law, we're not liable for any damages arising from your use of Pond. Use at your own risk."] },
  { h: 'Things That Could Get You Banned', p: ['Serious violations = immediate ban:'], list: ['• Posting illegal content', '• Harassment or abuse', '• Creating multiple accounts to evade limits', '• Attempting to hack or break the platform', '• Spamming or commercial use without permission'] },
  { h: 'Privacy', p: ['Your privacy is important. See our Privacy Policy for how we handle your data.'] },
  { h: 'Intellectual Property', sub: 'Our Stuff:', p: ["Pond's name, logo, design, and code are ours (or our licensors'). You can't use them without permission."] },
  { sub: 'Your Stuff:', p: ["You keep ownership of your content. We don't claim it."] },
  { h: 'Termination', sub: 'You can leave anytime:', p: ['You can delete your account in settings. Pond removes your uploaded photos before it finishes deleting your login, profile, posts, comments, reactions, connections and posting history. Sign-in and security records can retain your account ID, email address and IP address. Your account ID may remain in the audience list on someone else’s post. The app clears drafts on the device you use. Other devices and people who saved your content may still have copies.'] },
  { sub: 'We can terminate accounts:', p: ['For violations of these Terms or if we decide to shut down Pond.'] },
  { h: 'Changes to These Terms', p: ["We may update these Terms. If we make significant changes, we'll notify you via email or the app. Continued use means you accept the changes."] },
  { h: 'Governing Law', p: ['These Terms are governed by the laws of Canada and the Province of Ontario. Any disputes will be resolved in the courts of Ontario.'] },
  { h: 'Contact', p: ['Questions? Concerns? Contact us at: mccarty.matthew15@gmail.com'] },
  { divider: true, h: 'Quick Summary', list: ['✓ Be respectful and follow the law', '✓ You can post 5 times per day', '✓ Nightly cleanup covers unpinned posts once they are 30 days old', '✓ We can remove content or ban accounts that break rules', '✓ This is a hobby project - use at your own risk', '✓ You own your content, but grant us permission to display it'], bold: "That's it! Enjoy Pond responsibly." },
];

export default function TermsOfUseScreen({ navigation }: ScreenProps<'TermsOfUse'>) {
  return <LegalDocument title="Terms of Use" updated="November 22, 2026" blocks={BLOCKS} onBack={() => navigation.goBack()} />;
}
