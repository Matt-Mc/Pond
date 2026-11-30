import React, { useEffect, useRef, useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { canInviteToMoment, createMomentInvite } from '../lib/momentInvites';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { useToast } from '../lib/ToastContext';

type ShareState =
  | { kind: 'idle' | 'creating' | 'failed' }
  | { kind: 'ready'; url: string; open: boolean };

type Props = {
  postId: string;
  userId: string;
  button: (label: string, press: () => void, primary?: boolean, disabled?: boolean) => React.ReactNode;
};

export default function MomentInviteShare({ postId, userId, button }: Props) {
  const { palette: p } = usePondTheme();
  const toast = useToast();
  const [eligibility, setEligibility] = useState<'checking' | 'eligible' | 'unavailable' | 'failed'>('checking');
  const [check, setCheck] = useState(0);
  const [share, setShare] = useState<ShareState>({ kind: 'idle' });
  const creating = useRef(false);

  useEffect(() => {
    let current = true;
    canInviteToMoment(userId, postId).then(eligible => {
      if (current) setEligibility(eligible ? 'eligible' : 'unavailable');
    }).catch(() => {
      if (current) setEligibility('failed');
    });
    return () => { current = false; };
  }, [userId, postId, check]);

  async function openShare() {
    if (share.kind === 'ready') {
      setShare({ ...share, open: true });
      return;
    }
    if (creating.current) return;
    creating.current = true;
    setShare({ kind: 'creating' });
    try {
      const url = await createMomentInvite(userId, postId);
      setShare({ kind: 'ready', url, open: true });
    } catch {
      setShare({ kind: 'failed' });
    } finally {
      creating.current = false;
    }
  }

  async function copyLink(url: string) {
    try {
      if (!await Clipboard.setStringAsync(url)) throw new Error('Clipboard unavailable');
      toast.showSuccess('Invite link copied.');
    } catch {
      toast.showError('Couldn’t copy the link. You can select and copy it below.');
    }
  }

  async function shareLink(url: string) {
    try {
      if (Platform.OS === 'web') {
        await navigator.share({ title: 'Join Pond', url });
      } else {
        await Share.share({ message: url, title: 'Join Pond' });
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      toast.showError('Couldn’t share the link. You can copy it instead.');
    }
  }

  const textStyle = { color: p.text, lineHeight: 24 };
  if (eligibility === 'checking') return <Text accessibilityLiveRegion="polite" style={textStyle}>Checking who can see this moment…</Text>;
  if (eligibility === 'failed') return <View style={{ gap: 8 }}>
    <Text accessibilityRole="alert" style={{ color: p.danger }}>Couldn’t check who can see this moment.</Text>
    {button('Try again', () => { setEligibility('checking'); setCheck(n => n + 1); })}
  </View>;
  if (eligibility === 'unavailable') return <Text style={textStyle}>
    A link to this moment requires an All friends audience. You can still send a general invite.
  </Text>;

  return <View style={{ gap: 12 }}>
    <Text style={textStyle}>Accepting makes you Pond friends and gives your friend access to your All friends posts.</Text>
    {share.kind === 'failed' && <Text accessibilityRole="alert" style={{ color: p.danger }}>
      Couldn’t create your invite link. Your moment is posted.
    </Text>}
    {share.kind === 'ready' && share.open ? <>
      <Text selectable style={{ color: p.accent }}>{share.url}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {button('Copy link', () => void copyLink(share.url), true)}
        {(Platform.OS !== 'web' || typeof navigator.share === 'function') &&
          button('Share link', () => void shareLink(share.url))}
        {button('Close sharing', () => setShare({ ...share, open: false }))}
      </View>
    </> : <View style={{ alignSelf: 'flex-start' }}>
      {button(share.kind === 'creating' ? 'Creating invite…' : share.kind === 'failed' ? 'Retry invite'
        : 'Invite a friend to this moment', () => void openShare(), true, share.kind === 'creating')}
    </View>}
  </View>;
}
