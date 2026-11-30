import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import PublicPageShell from '../components/PublicPageShell';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { InvitePreview, isInvitePreview, readAcceptedInvite } from '../lib/momentInvites';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { ScreenProps } from '../navigation/types';

type Props = ScreenProps<'ConnectionInvite'> & { inviteKey: string; onFinish: () => void };

export default function ConnectionInviteScreen({ navigation, inviteKey, onFinish }: Props) {
  const { user } = useAuth();
  const { palette } = usePondTheme();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    void (async () => {
      const { data, error: failure } = await supabase.rpc('preview_connection_invite', { p_key: inviteKey }).maybeSingle();
      if (!current) return;
      const valid = isInvitePreview(data);
      setPreview(valid ? data : null);
      if (failure || (data !== null && !valid)) setError('Your invitation could not be loaded.');
      setLoading(false);
    })();
    return () => { current = false; };
  }, [inviteKey, attempt, user?.id]);

  function leave(postId?: string) {
    if (locked.current) return;
    navigation.reset(user ? { index: postId ? 1 : 0, routes: [
      { name: 'Feed' }, ...(postId ? [{ name: 'Post' as const, params: { postId } }] : []),
    ] } : { index: 0, routes: [{ name: 'Landing' }] });
    onFinish();
  }

  async function accept() {
    if (!user || !preview || locked.current) return;
    locked.current = true; setBusy(true); setError('');
    let postId: string | undefined;
    try {
      const { data, error: failure } = await supabase.rpc('accept_connection_invite_with_target', { p_key: inviteKey }).single();
      if (!mounted.current) return;
      if (failure) {
        if (failure.message === 'Invite unavailable') { setPreview(null); return; }
        if (failure.message === 'Friend limit reached') { setError('One of you has reached the friend limit.'); return; }
        throw failure;
      }
      const connection = readAcceptedInvite(data);
      if (connection.kind === 'pending') {
        setResult('Friend request sent. You can read their updates once they accept.');
        return;
      }
      const visiblePosts = supabase.from('posts').select('id').eq('user_id', connection.inviterId);
      if (connection.kind === 'moment') {
        const target = connection.postId ? await visiblePosts.eq('id', connection.postId).maybeSingle() : null;
        if (target?.error) throw target.error;
        if (!mounted.current) return;
        postId = target?.data?.id;
        if (!postId) setResult('You’re connected. This moment is unavailable.');
      } else {
        const first = await visiblePosts.order('created_at').order('id').limit(1).maybeSingle();
        if (first.error) throw first.error;
        if (!mounted.current) return;
        postId = first.data?.id;
        if (!postId) setResult(`You’re connected. ${preview.inviter_name} hasn’t shared an update yet. Their first one will appear in your feed.`);
      }
    } catch {
      if (mounted.current) setError('Couldn’t finish opening your invitation. Please try again.');
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
    if (postId && mounted.current) leave(postId);
  }

  const button = (label: string, press: () => void) => <Pressable accessibilityRole="button" disabled={busy}
    onPress={press} style={{ padding: 14, minHeight: 48, borderRadius: 24, marginTop: 18, backgroundColor: palette.action }}>
    <Text style={{ color: palette.onAccent, textAlign: 'center', fontWeight: '600' }}>{label}</Text>
  </Pressable>;
  const name = preview?.inviter_name;
  const title = result ? 'Your connection' : preview?.own_invite ? 'Your invitation'
    : name ? `${name} invited you to Pond` : 'Pond invitation';
  return <PublicPageShell variant="hero" title={title} onBack={() => leave()}>
    {loading ? <ActivityIndicator accessibilityLabel="Loading invitation" color={palette.accent} /> :
      <>
        {error ? <Text accessibilityRole="alert" style={{ color: palette.danger }}>{error}</Text> : null}
        <Text style={{ color: palette.textSoft, lineHeight: 24 }}>
          {result || (preview?.own_invite ? 'Share this invitation with a friend.' :
            preview ? (preview.personal ? 'Accept to become friends and see each other’s updates.' :
              'This signup link lets you request a connection with your friend.') :
            error ? '' : 'This invitation is unavailable. Ask your friend for a new link.')}
        </Text>
        {result || preview?.own_invite || (!preview && !error) ? button('Continue to Pond', () => leave()) :
          !preview ? button('Try again', () => setAttempt(n => n + 1)) :
          !user ? button('Join or log in', () => navigation.navigate('Login', { inviteKey, inviterName: preview.inviter_name })) :
          button(busy ? 'Opening invitation…' : preview.personal ? 'Accept connection' : 'Connect with friend', accept)}
        {preview && !preview.own_invite && !result && <Pressable accessibilityRole="button" disabled={busy}
          onPress={() => leave()} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 8 }}>
          <Text style={{ color: palette.subtext }}>Skip invitation</Text>
        </Pressable>}
      </>}
  </PublicPageShell>;
}
