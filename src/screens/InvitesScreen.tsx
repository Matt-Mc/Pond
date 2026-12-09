import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Share, RefreshControl } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useMiniProfile } from '../components/MiniProfile';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import LoadingFrog from '../components/LoadingFrog';
import Avatar from '../components/Avatar';
import { BackHeader } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { useToast } from '../lib/ToastContext';
import {
  getOrCreateInviteCode, getUserReferrals, getUserInviteStats, getTopInviters,
  generateInviteUrl, formatInviteCode, InviteCode, UserReferralWithProfile, InviteStats, TopInviter,
} from '../lib/invites';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { supabase } from '../lib/supabase';

const TABS = ['share', 'referrals', 'leaderboard'] as const;
const RANK_COLORS = ['text-yellow-500', 'text-gray-400', 'text-orange-600'];
const MEDALS = ['🏆', '🥈', '🥉'];

export default function InvitesScreen({ navigation }: ScreenProps<'Invites'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const openProfile = useMiniProfile();

  const [inviteCode, setInviteCode] = useState<InviteCode | null>(null);
  const [inviteUrl, setInviteUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [referrals, setReferrals] = useState<UserReferralWithProfile[]>([]);
  const [stats, setStats] = useState<InviteStats | null>(null);
  const [topInviters, setTopInviters] = useState<TopInviter[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('share');

  const loadInviteData = async (isRefresh = false) => {
    if (!user) return;
    if (!isRefresh) setLoading(true);
    try {
      const [code, refs, st, top] = await Promise.all([
        getOrCreateInviteCode(user.id), getUserReferrals(user.id), getUserInviteStats(user.id), getTopInviters(10),
      ]);
      setInviteCode(code);
      if (!code) toast.showError('Your invitation could not be loaded. Refresh to try again.');
      setReferrals(refs); setStats(st); setTopInviters(top);
    } catch (e) {
      console.error('Error loading invite data:', e);
      toast.showError('Failed to load invite data');
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { if (user) void loadInviteData(); }, [user]);

  const copy = async (text: string, msg: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    toast.showSuccess(msg);
  };

  const createLink = async () => {
    if (!inviteCode || creating) return;
    setCreating(true);
    try {
      const { data, error } = await supabase.rpc('create_personal_invite', { p_code_id: inviteCode.id });
      if (error || !data) throw error;
      setInviteUrl(generateInviteUrl(data));
    } catch { toast.showError('Your personal invitation could not be created. Please try again.'); }
    finally { setCreating(false); }
  };

  const handleShare = async () => {
    if (!inviteCode || !inviteUrl) return;
    try {
      await Share.share({ message: `Join me on Pond and see what I’ve been sharing.\n\n${inviteUrl}`, title: 'Join Pond', url: inviteUrl });
    } catch (e: any) {
      if (e.message !== 'User cancelled share') { console.error('Error sharing:', e); toast.showError('Failed to share invite'); }
    }
  };

  const tabLabel = (t: (typeof TABS)[number]) => t === 'share' ? 'Share' : t === 'referrals' ? `My Invites (${referrals.length})` : 'Leaderboard';

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Back to Profile" onBack={() => navigation.goBack()} />

      {stats && !loading && (
        <View className="bg-pond-surface border-b border-pond-sand/30 px-4 py-4 flex-row justify-around">
          <View className="items-center">
            <Text className="text-3xl font-heading font-bold text-pond-accent">{stats.successful_signups}</Text>
            <Text className="text-pond-subtext text-xs mt-1">Successful Referrals</Text>
          </View>
          <View className="items-center">
            <Text className="text-3xl font-heading font-bold text-pond-text">{stats.invite_rank || 0}</Text>
            <Text className="text-pond-subtext text-xs mt-1">Rank</Text>
          </View>
        </View>
      )}

      <View className="flex-row bg-pond-surface border-b border-pond-sand/30">
        {TABS.map(tab => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} className={`flex-1 py-3 ${activeTab === tab ? 'border-b-2 border-pond-accent' : ''}`}>
            <Text className={`text-center font-heading font-semibold ${activeTab === tab ? 'text-pond-accent' : 'text-pond-subtext'}`}>{tabLabel(tab)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && !refreshing ? (
        <View className="flex-1 items-center justify-center">
          <LoadingFrog message="Loading invites..." />
          <Text className="text-pond-subtext mt-4">Loading invite data...</Text>
        </View>
      ) : (
        <PondScrollView className="flex-1" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadInviteData(true); }} tintColor={palette.accent} />}>
          <View className="w-full max-w-3xl mx-auto px-4 py-6">
            {activeTab === 'share' && (
              <View>
                <Text className="text-2xl font-heading font-bold text-pond-text mb-2">Your Invite Link</Text>
                <Text className="text-pond-subtext text-sm mb-6">Create a personal link for one friend. Whoever accepts it can see your updates. Each link lasts seven days.</Text>
                {inviteCode && (
                  <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 mb-4 shadow-soft-xs">
                    <TouchableOpacity accessibilityRole="button" disabled={creating} onPress={createLink} className="bg-pond-action border border-pond-accent py-3 rounded-full mb-3">
                      <Text className="text-white text-center font-semibold">{creating ? 'Creating…' : inviteUrl ? 'Create another personal link' : 'Create personal link'}</Text>
                    </TouchableOpacity>
                    {inviteUrl ? <>
                      <Text className="text-pond-subtext text-sm mb-2 mt-4">Your personal link</Text>
                      <View className="bg-pond-page border border-pond-sand/30 rounded-xl p-3 mb-4"><Text className="text-pond-text text-xs font-mono" numberOfLines={2}>{inviteUrl}</Text></View>
                      <View className="flex-row gap-3">
                        <TouchableOpacity onPress={() => copy(inviteUrl, 'Invite link copied!')} className="flex-1 bg-pond-action py-3 rounded-full"><Text className="text-white text-center font-semibold">Copy Link</Text></TouchableOpacity>
                        <TouchableOpacity onPress={handleShare} className="flex-1 bg-pond-action py-3 rounded-full"><Text className="text-white text-center font-semibold">Share</Text></TouchableOpacity>
                      </View>
                    </> : null}
                    <TouchableOpacity accessibilityRole="button" onPress={() => copy(generateInviteUrl(inviteCode.code), 'Signup link copied!')} className="py-3">
                      <Text className="text-pond-accent">Copy signup link · {formatInviteCode(inviteCode.code)}</Text>
                    </TouchableOpacity>
                    <View className="mt-6 pt-4 border-t border-pond-sand/30">
                      <View className="flex-row justify-between">
                        <Text className="text-pond-subtext text-sm">Times used:</Text>
                        <Text className="text-pond-text font-semibold">{inviteCode.uses_count}{inviteCode.max_uses ? ` / ${inviteCode.max_uses}` : ' (unlimited)'}</Text>
                      </View>
                      {inviteCode.expires_at && (
                        <View className="flex-row justify-between mt-2">
                          <Text className="text-pond-subtext text-sm">Expires:</Text>
                          <Text className="text-pond-text font-semibold">{new Date(inviteCode.expires_at).toLocaleDateString()}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}
                <View className="bg-pond-surface-muted border border-pond-border rounded-3xl p-4">
                  <Text className="text-pond-text text-sm font-semibold mb-2">💡 How it works</Text>
                  <Text className="text-pond-text text-sm leading-5">A personal link lets your friend accept and reply to your first available update. A signup link lets someone send you a friend request.</Text>
                </View>
              </View>
            )}

            {activeTab === 'referrals' && (
              <View>
                <Text className="text-2xl font-heading font-bold text-pond-text mb-2">People You Invited ({referrals.length})</Text>
                <Text className="text-pond-subtext text-sm mb-6">Users who signed up with your invite code</Text>
                {referrals.length ? referrals.map(r => (
                  <TouchableOpacity key={r.id} accessibilityRole="button" onPress={e => openProfile(r.invitee_id, r.invitee_profile, e)} className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-4 mb-3 shadow-soft-xs flex-row items-center">
                    <Avatar avatarUrl={r.invitee_profile?.avatar_url} displayName={r.invitee_profile?.display_name || 'User'} size="sm" className="mr-3" />
                    <View className="flex-1">
                      <Text className="text-pond-text font-heading font-semibold text-base">{r.invitee_profile?.display_name || 'User'}</Text>
                      <Text className="text-pond-subtext text-sm">Joined {new Date(r.signup_completed_at!).toLocaleDateString()}</Text>
                    </View>
                  </TouchableOpacity>
                )) : (
                  <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-8 items-center">
                    <Text className="text-pond-subtext text-center text-base">No invites sent yet</Text>
                    <Text className="text-pond-subtext text-center text-sm mt-2">Share your invite code to start building your community!</Text>
                  </View>
                )}
              </View>
            )}

            {activeTab === 'leaderboard' && (
              <View>
                <Text className="text-2xl font-heading font-bold text-pond-text mb-2">Top Inviters</Text>
                <Text className="text-pond-subtext text-sm mb-6">Users with the most successful invites</Text>
                {topInviters.length ? topInviters.map((inv, idx) => {
                  const isMe = inv.user_id === user?.id;
                  return (
                    <TouchableOpacity key={inv.user_id} accessibilityRole="button" onPress={e => openProfile(inv.user_id, inv, e)} className={`bg-pond-surface border rounded-3xl p-4 mb-3 shadow-soft-xs flex-row items-center ${isMe ? 'border-pond-accent' : 'border-pond-sand/50'}`}>
                      <View className="w-12 items-center"><Text className={`text-2xl font-bold ${RANK_COLORS[idx] || 'text-pond-subtext'}`}>#{idx + 1}</Text></View>
                      <Avatar avatarUrl={inv.avatar_url} displayName={inv.display_name} size="sm" className="mr-3" />
                      <View className="flex-1">
                        <View className="flex-row items-center">
                          <Text className="text-pond-text font-heading font-semibold text-base">{inv.display_name}</Text>
                          {isMe && <View className="bg-pond-action/10 rounded-full px-2 py-0.5 ml-2"><Text className="text-pond-accent text-xs font-semibold">You</Text></View>}
                        </View>
                        <Text className="text-pond-subtext text-sm">{inv.successful_signups} successful invite{inv.successful_signups !== 1 ? 's' : ''}</Text>
                      </View>
                      {idx < 3 && <Text className="text-2xl">{MEDALS[idx]}</Text>}
                    </TouchableOpacity>
                  );
                }) : (
                  <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-8 items-center">
                    <Text className="text-pond-subtext text-center text-base">No inviters yet</Text>
                    <Text className="text-pond-subtext text-center text-sm mt-2">Be the first to invite friends to Pond!</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        </PondScrollView>
      )}
    </PondScreen>
  );
}