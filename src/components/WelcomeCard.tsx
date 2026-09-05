import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../lib/AuthContext';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/ToastContext';

interface Props {
  onProfile: () => void;
  onInvite: () => void;
  onWrite: () => void;
  postVersion: number;
}

export default function WelcomeCard({ onProfile, onInvite, onWrite, postVersion }: Props) {
  const { user, profile } = useAuth();
  const { palette: p } = usePondTheme();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const [progress, setProgress] = useState<{ friends: boolean; posted: boolean } | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const key = `pond.welcome.v1:${user?.id}`;

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    void (async () => {
      try {
        if (await AsyncStorage.getItem(key) === 'dismissed') return;
        const [friends, posts] = await Promise.all([
          supabase.rpc('count_user_friends', { target_user_id: user.id }),
          supabase.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        ]);
        if (friends.error || posts.error) throw friends.error || posts.error;
        if (active) {
          setProgress({ friends: Number(friends.data) > 0, posted: Number(posts.count) > 0 });
          setDismissed(false); setFailed(false);
        }
      } catch { if (active) { setFailed(true); setDismissed(false); } }
    })();
    return () => { active = false; };
  }, [user?.id, key, postVersion, retry]));

  const steps = [
    { title: 'Make yourself at home', detail: 'Add a name and a little about you.', done: Boolean(profile?.display_name?.trim() && profile?.bio?.trim()), action: onProfile },
    { title: 'Connect with a friend', detail: 'Bring someone you’d love to hear from.', done: progress?.friends, action: onInvite },
    { title: 'Share a first moment', detail: 'A hello is a lovely place to start.', done: progress?.posted, action: onWrite },
  ];
  if (dismissed || (!progress && !failed) || (!failed && steps.every(step => step.done))) return null;

  return <View testID="welcome-card" style={{ marginBottom: 24, borderColor: p.border, borderWidth: 1, borderRadius: 20, padding: 20, backgroundColor: p.pageSoft }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: p.text, fontFamily: 'Manrope_600SemiBold', fontSize: 19 }}>Settle into your pond</Text>
        <Text style={{ color: p.subtext, fontSize: 12, marginTop: 4 }}>A few familiar faces. Five moments a day. No hurry.</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss getting started" style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }} onPress={async () => {
        try { await AsyncStorage.setItem(key, 'dismissed'); setDismissed(true); }
        catch { toast.showError('Your preference couldn’t be saved. Please try again.'); }
      }}><Text style={{ color: p.subtext, fontSize: 12 }}>Dismiss</Text></Pressable>
    </View>
    {failed ? <Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)} style={{ paddingVertical: 14 }}>
      <Text style={{ color: p.accent }}>We couldn’t check your progress. Try again.</Text>
    </Pressable> : <View style={{ flexDirection: width < 600 ? 'column' : 'row', gap: 12, marginTop: 16 }}>
      {steps.map((step, index) => <Pressable key={step.title} accessibilityRole="button" accessibilityLabel={`${step.title}${step.done ? ', complete' : ''}`} onPress={step.action}
        style={{ flex: width < 600 ? undefined : 1, flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 60, paddingVertical: 8 }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: step.done ? p.accent : p.surface, borderWidth: 1, borderColor: p.border, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: step.done ? p.onAccent : p.subtext, fontSize: 12 }}>{step.done ? '✓' : `0${index + 1}`}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.text, fontSize: 13, fontFamily: 'Manrope_600SemiBold' }}>{step.title}</Text>
          <Text style={{ color: p.subtext, fontSize: 12, lineHeight: 19, marginTop: 3 }}>{step.done ? 'You’re all set.' : step.detail}</Text>
        </View>
      </Pressable>)}
    </View>}
  </View>;
}
