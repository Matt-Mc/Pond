import { OpenProfile, useMiniProfile } from '../components/MiniProfile';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform, Share, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../lib/AuthContext';
import LoadingFrog from '../components/LoadingFrog';
import { useToast } from '../lib/ToastContext';
import {
  getOrCreateInviteCode,
  getUserReferrals,
  getUserInviteStats,
  getTopInviters,
  generateInviteUrl,
  formatInviteCode,
  InviteCode,
  UserReferralWithProfile,
  InviteStats,
  TopInviter,
} from '../lib/invites';
import Avatar from '../components/Avatar';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { supabase } from '../lib/supabase';

type TabType = 'share' | 'referrals' | 'leaderboard';

export default function InvitesScreen({ navigation }: ScreenProps<'Invites'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();

  const [inviteCode, setInviteCode] = useState<InviteCode | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [referrals, setReferrals] = useState<UserReferralWithProfile[]>([]);
  const [stats, setStats] = useState<InviteStats | null>(null);
  const [topInviters, setTopInviters] = useState<TopInviter[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('share');

  const onBack = () => navigation.goBack();
  const onNavigateToUserProfile = useMiniProfile();

  useEffect(() => {
    if (user) {
      loadInviteData();
    }
  }, [user]);

  const loadInviteData = async () => {
    if (!user) return;

    try {
      if (!refreshing) setLoading(true);

      // Get or create invite code
      const code = await getOrCreateInviteCode(user.id);
      setInviteCode(code);
      if (!code) toast.showError('Your invitation could not be loaded. Refresh to try again.');

      // Load referrals and stats in parallel
      const [referralsData, statsData, topInvitersData] = await Promise.all([
        getUserReferrals(user.id),
        getUserInviteStats(user.id),
        getTopInviters(10),
      ]);

      setReferrals(referralsData);
      setStats(statsData);
      setTopInviters(topInvitersData);
    } catch (error) {
      console.error('Error loading invite data:', error);
      toast.showError('Failed to load invite data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInviteData();
  };

  const handleCopyCode = async () => {
    if (!inviteCode) return;
    await Clipboard.setStringAsync(generateInviteUrl(inviteCode.code));
    toast.showSuccess('Signup link copied!');
  };

  const handleCopyLink = async () => {
    if (!inviteUrl) return;
    await Clipboard.setStringAsync(inviteUrl);
    toast.showSuccess('Invite link copied!');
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
      await Share.share({
        message: `Join me on Pond and see what I’ve been sharing.\n\n${inviteUrl}`,
        title: 'Join Pond',
        url: inviteUrl, // iOS will use this
      });
    } catch (error: any) {
      // User cancelled share, don't show error
      if (error.message !== 'User cancelled share') {
        console.error('Error sharing:', error);
        toast.showError('Failed to share invite');
      }
    }
  };

  const Container = PondScreen;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header */}
      <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4">
        <TouchableOpacity accessibilityRole="button" onPress={onBack} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-on-header text-lg mr-2">←</Text>
          <Text className="text-pond-on-header text-base">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Bar */}
      {stats && !loading && (
        <View className="bg-pond-surface border-b border-pond-sand/30 px-4 py-4">
          <View className="flex-row justify-around">
            <View className="items-center">
              <Text className="text-3xl font-heading font-bold text-pond-accent">{stats.successful_signups}</Text>
              <Text className="text-pond-subtext text-xs mt-1">Successful Referrals</Text>
            </View>
            <View className="items-center">
              <Text className="text-3xl font-heading font-bold text-pond-text">
                {stats.invite_rank || 0}
              </Text>
              <Text className="text-pond-subtext text-xs mt-1">Rank</Text>
            </View>
          </View>
        </View>
      )}

      {/* Tabs */}
      <View className="flex-row bg-pond-surface border-b border-pond-sand/30">
        <TouchableOpacity
          onPress={() => setActiveTab('share')}
          className={`flex-1 py-3 ${activeTab === 'share' ? 'border-b-2 border-pond-accent' : ''}`}
        >
          <Text className={`text-center font-heading font-semibold ${activeTab === 'share' ? 'text-pond-accent' : 'text-pond-subtext'}`}>
            Share
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('referrals')}
          className={`flex-1 py-3 ${activeTab === 'referrals' ? 'border-b-2 border-pond-accent' : ''}`}
        >
          <Text className={`text-center font-heading font-semibold ${activeTab === 'referrals' ? 'text-pond-accent' : 'text-pond-subtext'}`}>
            My Invites ({referrals.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('leaderboard')}
          className={`flex-1 py-3 ${activeTab === 'leaderboard' ? 'border-b-2 border-pond-accent' : ''}`}
        >
          <Text className={`text-center font-heading font-semibold ${activeTab === 'leaderboard' ? 'text-pond-accent' : 'text-pond-subtext'}`}>
            Leaderboard
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loading && !refreshing ? (
        <View className="flex-1 items-center justify-center">
          <LoadingFrog message="Loading invites..." />
          <Text className="text-pond-subtext mt-4">Loading invite data...</Text>
        </View>
      ) : (
        <PondScrollView
          className="flex-1"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />}
        >
          <View className="w-full max-w-3xl mx-auto px-4 py-6">
            {activeTab === 'share' && (
              <ShareTab
                inviteCode={inviteCode}
                inviteUrl={inviteUrl}
                onCopyCode={handleCopyCode}
                onCopyLink={handleCopyLink}
                onShare={handleShare}
                onCreate={createLink}
                creating={creating}
              />
            )}

            {activeTab === 'referrals' && (
              <ReferralsTab
                referrals={referrals}
                onNavigateToUserProfile={onNavigateToUserProfile}
              />
            )}

            {activeTab === 'leaderboard' && (
              <LeaderboardTab
                topInviters={topInviters}
                currentUserId={user?.id || ''}
                onNavigateToUserProfile={onNavigateToUserProfile}
              />
            )}
          </View>
        </PondScrollView>
      )}
    </Container>
  );
}

// ============================================================================
// TAB COMPONENTS
// ============================================================================

interface ShareTabProps {
  inviteCode: InviteCode | null;
  inviteUrl: string;
  onCopyCode: () => void;
  onCopyLink: () => void;
  onShare: () => void;
  onCreate: () => void;
  creating: boolean;
}

function ShareTab({ inviteCode, inviteUrl, onCopyCode, onCopyLink, onShare, onCreate, creating }: ShareTabProps) {
  return (
    <View>
      <Text className="text-2xl font-heading font-bold text-pond-text mb-2">Your Invite Link</Text>
      <Text className="text-pond-subtext text-sm mb-6">
        Create a personal link for one friend. Whoever accepts it can see your updates. Each link lasts seven days.
      </Text>

      {inviteCode && (
        <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 mb-4 shadow-soft-xs">
          <TouchableOpacity
            accessibilityRole="button" disabled={creating} onPress={onCreate}
            className="bg-pond-action border border-pond-accent py-3 rounded-full mb-3"
          >
            <Text className="text-white text-center font-semibold">{creating ? 'Creating…' : inviteUrl ? 'Create another personal link' : 'Create personal link'}</Text>
          </TouchableOpacity>

          {inviteUrl ? <>
          <Text className="text-pond-subtext text-sm mb-2 mt-4">Your personal link</Text>
          <View className="bg-pond-page border border-pond-sand/30 rounded-xl p-3 mb-4">
            <Text className="text-pond-text text-xs font-mono" numberOfLines={2}>
              {inviteUrl}
            </Text>
          </View>

          {/* Action Buttons */}
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={onCopyLink}
              className="flex-1 bg-pond-action py-3 rounded-full"
            >
              <Text className="text-white text-center font-semibold">Copy Link</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onShare}
              className="flex-1 bg-pond-action py-3 rounded-full"
            >
              <Text className="text-white text-center font-semibold">Share</Text>
            </TouchableOpacity>
          </View>

          {/* Stats */}
          </> : null}
          <TouchableOpacity accessibilityRole="button" onPress={onCopyCode} className="py-3">
            <Text className="text-pond-accent">Copy signup link · {formatInviteCode(inviteCode.code)}</Text>
          </TouchableOpacity>
          <View className="mt-6 pt-4 border-t border-pond-sand/30">
            <View className="flex-row justify-between">
              <Text className="text-pond-subtext text-sm">Times used:</Text>
              <Text className="text-pond-text font-semibold">
                {inviteCode.uses_count}
                {inviteCode.max_uses ? ` / ${inviteCode.max_uses}` : ' (unlimited)'}
              </Text>
            </View>
            {inviteCode.expires_at && (
              <View className="flex-row justify-between mt-2">
                <Text className="text-pond-subtext text-sm">Expires:</Text>
                <Text className="text-pond-text font-semibold">
                  {new Date(inviteCode.expires_at).toLocaleDateString()}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Info Box */}
      <View className="bg-pond-surface-muted border border-pond-border rounded-3xl p-4">
        <Text className="text-pond-text text-sm font-semibold mb-2">💡 How it works</Text>
        <Text className="text-pond-text text-sm leading-5">
          A personal link lets your friend accept and reply to your first available update.
          A signup link lets someone send you a friend request.
        </Text>
      </View>
    </View>
  );
}

interface ReferralsTabProps {
  referrals: UserReferralWithProfile[];
  onNavigateToUserProfile: OpenProfile;
}

function ReferralsTab({ referrals, onNavigateToUserProfile }: ReferralsTabProps) {
  return (
    <View>
      <Text className="text-2xl font-heading font-bold text-pond-text mb-2">
        People You Invited ({referrals.length})
      </Text>
      <Text className="text-pond-subtext text-sm mb-6">
        Users who signed up with your invite code
      </Text>

      {referrals.length > 0 ? (
        referrals.map((referral) => (
          <TouchableOpacity
            key={referral.id}
            accessibilityRole="button" onPress={event => onNavigateToUserProfile(referral.invitee_id, referral.invitee_profile, event)}
            className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-4 mb-3 shadow-soft-xs"
          >
            <View className="flex-row items-center">
              <Avatar
                avatarUrl={referral.invitee_profile?.avatar_url}
                displayName={referral.invitee_profile?.display_name || 'User'}
                size="sm"
                className="mr-3"
              />
              <View className="flex-1">
                <Text className="text-pond-text font-heading font-semibold text-base">
                  {referral.invitee_profile?.display_name || 'User'}
                </Text>
                <Text className="text-pond-subtext text-sm">
                  Joined {new Date(referral.signup_completed_at!).toLocaleDateString()}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-8 items-center">
          <Text className="text-pond-subtext text-center text-base">
            No invites sent yet
          </Text>
          <Text className="text-pond-subtext text-center text-sm mt-2">
            Share your invite code to start building your community!
          </Text>
        </View>
      )}
    </View>
  );
}

interface LeaderboardTabProps {
  topInviters: TopInviter[];
  currentUserId: string;
  onNavigateToUserProfile: OpenProfile;
}

function LeaderboardTab({ topInviters, currentUserId, onNavigateToUserProfile }: LeaderboardTabProps) {
  return (
    <View>
      <Text className="text-2xl font-heading font-bold text-pond-text mb-2">Top Inviters</Text>
      <Text className="text-pond-subtext text-sm mb-6">
        Users with the most successful invites
      </Text>

      {topInviters.length > 0 ? (
        topInviters.map((inviter, index) => {
          const isCurrentUser = inviter.user_id === currentUserId;
          const rankColors = ['text-yellow-500', 'text-gray-400', 'text-orange-600'];
          const rankColor = index < 3 ? rankColors[index] : 'text-pond-subtext';

          return (
            <TouchableOpacity
              key={inviter.user_id}
              accessibilityRole="button" onPress={event => onNavigateToUserProfile(inviter.user_id, inviter, event)}
              className={`bg-pond-surface border rounded-3xl p-4 mb-3 shadow-soft-xs ${isCurrentUser ? 'border-pond-accent' : 'border-pond-sand/50'
                }`}
            >
              <View className="flex-row items-center">
                {/* Rank */}
                <View className="w-12 items-center">
                  <Text className={`text-2xl font-bold ${rankColor}`}>
                    #{index + 1}
                  </Text>
                </View>

                {/* Avatar */}
                <Avatar
                  avatarUrl={inviter.avatar_url}
                  displayName={inviter.display_name}
                  size="sm"
                  className="mr-3"
                />

                {/* User Info */}
                <View className="flex-1">
                  <View className="flex-row items-center">
                    <Text className="text-pond-text font-heading font-semibold text-base">
                      {inviter.display_name}
                    </Text>
                    {isCurrentUser && (
                      <View className="bg-pond-action/10 rounded-full px-2 py-0.5 ml-2">
                        <Text className="text-pond-accent text-xs font-semibold">You</Text>
                      </View>
                    )}
                  </View>
                  <Text className="text-pond-subtext text-sm">
                    {inviter.successful_signups} successful invite{inviter.successful_signups !== 1 ? 's' : ''}
                  </Text>
                </View>

                {/* Trophy for top 3 */}
                {index < 3 && (
                  <Text className="text-2xl">
                    {index === 0 ? '🏆' : index === 1 ? '🥈' : '🥉'}
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })
      ) : (
        <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-8 items-center">
          <Text className="text-pond-subtext text-center text-base">
            No inviters yet
          </Text>
          <Text className="text-pond-subtext text-center text-sm mt-2">
            Be the first to invite friends to Pond!
          </Text>
        </View>
      )}
    </View>
  );
}
