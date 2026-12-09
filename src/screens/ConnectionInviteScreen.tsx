import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import PublicPageShell from '../components/PublicPageShell';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { InvitePreview, isInvitePreview, readAcceptedInvite } from '../lib/momentInvites';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { ScreenProps } from '../navigation/types';

export default function ConnectionInviteScreen({ navigation, inviteKey, onFinish }: ScreenProps<'ConnectionInvite'> & { inviteKey: string; onFinish: () => void }) {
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

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let cur = true;
    setLoading(true); setError('');
    void supabase.rpc('preview_connection_invite', { p_key: inviteKey }).maybeSingle().then(({ data, error: fail }) => {
      if (!cur) return;
      const valid = isInvitePreview(data);
      setPreview(valid ? data : null);
      if (fail || (data !== null && !valid)) setError('Your invitation could not be loaded.');
      setLoading(false);
    });
    return () => { cur = false; };
  }, [inviteKey, attempt, user?.id]);

  const leave = (postId?: string) => {
    if (locked.current) return;
    navigation.reset(user
      ? { index: postId ? 1 : 0, routes: [{ name: 'Feed' }, ...(postId ? [{ name: 'Post' as const, params: { postId } }] : [])] }
      : { index: 0, routes: [{ name: 'Landing' }] });
    onFinish();
  };

  const accept = async () => {
    if (!user || !preview || locked.current) return;
    locked.current = true; setBusy(true); setError('');
    let postId: string | undefined;
    try {
      const { data, error: fail } = await supabase.rpc('accept_connection_invite_with_target', { p_key: inviteKey }).single();
      if (!mounted.current) return;
      if (fail) {
        if (fail.message === 'Invite unavailable') { setPreview(null); return; }
        if (fail.message === 'Friend limit reached') { setError('One of you has reached the friend limit.'); return; }
        throw fail;
      }
      const conn = readAcceptedInvite(data);
      if (conn.kind === 'pending') return setResult('Friend request sent. You can read their updates once they accept.');
      const q = supabase.from('posts').select('id').eq('user_id', conn.inviterId);
      const res = conn.kind === 'moment'
        ? (conn.postId ? await q.eq('id', conn.postId).maybeSingle() : null)
        : await q.order('created_at').order('id').limit(1).maybeSingle();
      if (res?.error) throw res.error;
      if (!mounted.current) return;
      postId = res?.data?.id;
      if (!postId) {
        setResult(conn.kind === 'moment'
          ? 'You’re connected. This moment is unavailable.'
          : `You’re connected. ${preview.inviter_name} hasn’t shared an update yet. Their first one will appear in your feed.`);
      }
    } catch { if (mounted.current) setError('Couldn’t finish opening your invitation. Please try again.'); }
    finally { locked.current = false; if (mounted.current) setBusy(false); }
    if (postId && mounted.current) leave(postId);
  };

  const btn = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ padding: 14, minHeight: 48, borderRadius: 24, marginTop: 18, backgroundColor: palette.action }}>
      <Text style={{ color: palette.onAccent, textAlign: 'center', fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  const title = result ? 'Your connection' : preview?.own_invite ? 'Your invitation' : preview?.inviter_name ? `${preview.inviter_name} invited you to Pond` : 'Pond invitation';
  const body = result || (preview?.own_invite ? 'Share this invitation with a friend.'
    : preview ? (preview.personal ? 'Accept to become friends and see each other’s updates.' : 'This signup link lets you request a connection with your friend.')
    : error ? '' : 'This invitation is unavailable. Ask your friend for a new link.');

  return (
    <PublicPageShell variant="hero" title={title} onBack={() => leave()}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading invitation" color={palette.accent} /> : <>
        {!!error && <Text accessibilityRole="alert" style={{ color: palette.danger }}>{error}</Text>}
        <Text style={{ color: palette.textSoft, lineHeight: 24 }}>{body}</Text>
        {result || preview?.own_invite || (!preview && !error) ? btn('Continue to Pond', () => leave())
          : !preview ? btn('Try again', () => setAttempt(n => n + 1))
          : !user ? btn('Join or log in', () => navigation.navigate('Login', { inviteKey, inviterName: preview.inviter_name }))
          : btn(busy ? 'Opening invitation…' : preview.personal ? 'Accept connection' : 'Connect with friend', accept)}
        {preview && !preview.own_invite && !result && (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => leave()} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 8 }}>
            <Text style={{ color: palette.subtext }}>Skip invitation</Text>
          </Pressable>
        )}
      </>}
    </PublicPageShell>
  );
}