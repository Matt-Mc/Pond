import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { useToast } from '../lib/ToastContext';
import { TourStep } from '../navigation/types';

export default function WelcomeCard({ postVersion, onOpen }: { postVersion: number; onOpen: (step: TourStep) => void }) {
  const { user } = useAuth();
  const { palette: p } = usePondTheme();
  const toast = useToast();
  const [step, setStep] = useState<TourStep | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const key = `pond.welcome.v1:${user?.id}`;
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    void (async () => {
      try {
        const saved = await AsyncStorage.getItem(key);
        let next: TourStep | null = null;
        if (saved !== 'dismissed') {
          const [friends, posts] = await Promise.all([
            supabase.rpc('count_user_friends', { target_user_id: user.id }),
            supabase.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
          ]);
          if (friends.error || posts.error) throw friends.error || posts.error;
          if (saved === 'invite' || (Number(posts.count) > 0 && (saved === 'writing' || !Number(friends.data)))) next = 'invite';
          else if (!Number(posts.count)) next = saved === 'writing' || saved === 'frog' ? saved : 'welcome';
        }
        if (active) { setStep(next); setFailed(false); }
      } catch { if (active) setFailed(true); }
    })();
    return () => { active = false; };
  }, [user?.id, key, retry, postVersion]));
  if (!step && !failed) return null;
  async function dismiss() {
    try { await AsyncStorage.setItem(key, 'dismissed'); setStep(null); setFailed(false); }
    catch { toast.showError('Your preference couldn’t be saved. Please try again.'); }
  }
  return <View testID="welcome-card" style={{ flexDirection: 'row', alignItems: 'center', padding: 12,
    gap: 8, backgroundColor: p.pageSoft, borderColor: p.border, borderWidth: 1, borderRadius: 20, marginBottom: 18 }}>
    <Pressable accessibilityRole="button" onPress={() => failed ? setRetry(n => n + 1) : step && onOpen(step)}
      style={{ flex: 1, paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: p.accent, fontFamily: 'Manrope_700Bold', fontSize: 16 }}>
        {failed ? 'Retry getting started' : step === 'welcome' ? 'Take a quick tour of Pond' : 'Continue your Pond tour'}
      </Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss getting started" onPress={dismiss}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }}>
      <Text style={{ color: p.subtext }}>Dismiss</Text>
    </Pressable>
  </View>;
}
