import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { useToast } from '../lib/ToastContext';
import { readTourProgress, saveTourProgress, TourProgress } from '../lib/welcomeTourProgress';

export default function WelcomeCard({ postVersion, onOpen }: { postVersion: number; onOpen: (progress: TourProgress) => void }) {
  const { user } = useAuth();
  const { palette: p } = usePondTheme();
  const toast = useToast();
  const [progress, setProgress] = useState<TourProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const userId = user?.id;
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!userId) return;
    void (async () => {
      try {
        const saved = await readTourProgress(userId);
        let next: TourProgress | null = null;
        if (saved !== 'dismissed') {
          const [friends, posts] = await Promise.all([
            supabase.rpc('count_user_friends', { target_user_id: userId }),
            supabase.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
          ]);
          if (friends.error || posts.error) throw friends.error || posts.error;
          if (saved?.step === 'invite') next = saved;
          else if (Number(posts.count) > 0 && (saved?.step === 'writing' || !Number(friends.data))) next = { step: 'invite' };
          else if (!Number(posts.count)) next = saved?.step === 'writing' || saved?.step === 'frog' ? saved : { step: 'welcome' };
        }
        if (active) { setProgress(next); setFailed(false); }
      } catch { if (active) setFailed(true); }
    })();
    return () => { active = false; };
  }, [userId, retry, postVersion]));
  if (!userId || (!progress && !failed)) return null;
  async function dismiss() {
    if (!userId) return;
    try { await saveTourProgress(userId, 'dismissed'); setProgress(null); setFailed(false); }
    catch { toast.showError('Your preference couldn’t be saved. Please try again.'); }
  }
  return <View testID="welcome-card" style={{ flexDirection: 'row', alignItems: 'center', padding: 12,
    gap: 8, backgroundColor: p.pageSoft, borderColor: p.border, borderWidth: 1, borderRadius: 20, marginBottom: 18 }}>
    <Pressable accessibilityRole="button" onPress={() => failed ? setRetry(n => n + 1) : progress && onOpen(progress)}
      style={{ flex: 1, paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: p.accent, fontFamily: 'Manrope_700Bold', fontSize: 16 }}>
        {failed ? 'Retry getting started' : progress?.step === 'welcome' ? 'Take a quick tour of Pond' : 'Continue your Pond tour'}
      </Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss getting started" onPress={dismiss}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }}>
      <Text style={{ color: p.subtext }}>Dismiss</Text>
    </Pressable>
  </View>;
}
