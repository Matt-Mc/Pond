import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform, Share, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../lib/AuthContext';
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

interface InvitesScreenProps {
  onBack: () => void;
  onNavigateToUserProfile: (userId: string) => void;
}

type TabType = 'share' | 'referrals' | 'leaderboard';

export default function InvitesScreen({ onBack, onNavigateToUserProfile }: InvitesScreenProps) {
  const { user } = useAuth();
  const toast = useToast();

  const [inviteCode, setInviteCode] = useState<InviteCode | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string>('');
  const [referrals, setReferrals] = useState<UserReferralWithProfile[]>([]);
  const [stats, setStats] = useState<InviteStats | null>(null);
  const [topInviters, setTopInviters] = useState<TopInviter[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('share');

  useEffect(() => {
    if (user) {
      loadInviteData();
    }
  }, [user]);

  const loadInviteData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get or create invite code
      const code = await getOrCreateInviteCode(user.id);
      if (code) {
        setInviteCode(code);
        setInviteUrl(generateInviteUrl(code.code));
      }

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
    }
  };

  const handleCopyCode = async () => {
    if (!inviteCode) return;
    await Clipboard.setStringAsync(inviteCode.code);
    toast.showSuccess('Invite code copied!');
  };

  const handleCopyLink = async () => {
    if (!inviteUrl) return;
    await Clipboard.setStringAsync(inviteUrl);
    toast.showSuccess('Invite link copied!');
  };

  const handleShare = async () => {
    if (!inviteCode || !inviteUrl) return;

    try {
      await Share.share({
        message: `Join me on Pond - a slow social media platform! Use invite code: ${inviteCode.code}\n\n${inviteUrl}`,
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

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      {/* Header */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-teal-400 text-lg mr-2">←</Text>
          <Text className="text-teal-400 text-base">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Bar */}
      {stats && !loading && (
        <View className="bg-slate-800 border-b border-slate-600 px-4 py-4">
          <View className="flex-row justify-around">
            <View className="items-center">
              <Text className="text-2xl font-bold text-teal-400">{stats.successful_signups}</Text>
              <Text className="text-slate-400 text-xs mt-1">Successful</Text>
            </View>
            <View className="items-center">
              <Text className="text-2xl font-bold text-yellow-400">{stats.pending_invites}</Text>
              <Text className="text-slate-400 text-xs mt-1">Pending</Text>
            </View>
            <View className="items-center">
              <Text className="text-2xl font-bold text-white">
                {stats.invite_rank > 0 ? `#${stats.invite_rank}` : '—'}
              </Text>
              <Text className="text-slate-400 text-xs mt-1">Rank</Text>
            </View>
          </View>
        </View>
      )}

      {/* Tabs */}
      <View className="flex-row bg-slate-800 border-b border-slate-700">
        <TouchableOpacity
          onPress={() => setActiveTab('share')}
          className={`flex-1 py-3 ${activeTab === 'share' ? 'border-b-2 border-teal-400' : ''}`}
        >
          <Text className={`text-center font-semibold ${activeTab === 'share' ? 'text-teal-400' : 'text-slate-400'}`}>
            Share
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('referrals')}
          className={`flex-1 py-3 ${activeTab === 'referrals' ? 'border-b-2 border-teal-400' : ''}`}
        >
          <Text className={`text-center font-semibold ${activeTab === 'referrals' ? 'text-teal-400' : 'text-slate-400'}`}>
            My Invites ({referrals.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('leaderboard')}
          className={`flex-1 py-3 ${activeTab === 'leaderboard' ? 'border-b-2 border-teal-400' : ''}`}
        >
          <Text className={`text-center font-semibold ${activeTab === 'leaderboard' ? 'text-teal-400' : 'text-slate-400'}`}>
            Leaderboard
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#2dd4bf" />
          <Text className="text-slate-400 mt-4">Loading invite data...</Text>
        </View>
      ) : (
        <ScrollView className="flex-1">
          <View className="w-full max-w-3xl mx-auto px-4 py-6">
            {activeTab === 'share' && (
              <ShareTab
                inviteCode={inviteCode}
                inviteUrl={inviteUrl}
                onCopyCode={handleCopyCode}
                onCopyLink={handleCopyLink}
                onShare={handleShare}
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
        </ScrollView>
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
}

function ShareTab({ inviteCode, inviteUrl, onCopyCode, onCopyLink, onShare }: ShareTabProps) {
  return (
    <View>
      <Text className="text-xl font-bold text-white mb-2">Your Invite Link</Text>
      <Text className="text-slate-400 text-sm mb-6">
        Share this link with friends to invite them to Pond. Track who joins and climb the leaderboard!
      </Text>

      {inviteCode && (
        <View className="bg-slate-800 border border-slate-600 rounded-lg p-6 mb-4">
          {/* Invite Code Display */}
          <Text className="text-slate-400 text-sm mb-2">Your Invite Code:</Text>
          <View className="bg-slate-900 rounded-lg p-4 mb-4 items-center">
            <Text className="text-3xl font-mono font-bold text-teal-400 tracking-wider">
              {formatInviteCode(inviteCode.code)}
            </Text>
          </View>

          {/* Copy Code Button */}
          <TouchableOpacity
            onPress={onCopyCode}
            className="bg-teal-600 py-3 rounded-lg mb-3"
          >
            <Text className="text-white text-center font-semibold">Copy Code</Text>
          </TouchableOpacity>

          {/* Invite URL Display */}
          <Text className="text-slate-400 text-sm mb-2 mt-4">Or share this link:</Text>
          <View className="bg-slate-900 rounded-lg p-3 mb-4">
            <Text className="text-slate-300 text-xs font-mono" numberOfLines={2}>
              {inviteUrl}
            </Text>
          </View>

          {/* Action Buttons */}
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={onCopyLink}
              className="flex-1 bg-blue-600 py-3 rounded-lg"
            >
              <Text className="text-white text-center font-semibold">Copy Link</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onShare}
              className="flex-1 bg-green-600 py-3 rounded-lg"
            >
              <Text className="text-white text-center font-semibold">Share</Text>
            </TouchableOpacity>
          </View>

          {/* Stats */}
          <View className="mt-6 pt-4 border-t border-slate-700">
            <View className="flex-row justify-between">
              <Text className="text-slate-400 text-sm">Times used:</Text>
              <Text className="text-white font-semibold">
                {inviteCode.uses_count}
                {inviteCode.max_uses ? ` / ${inviteCode.max_uses}` : ' (unlimited)'}
              </Text>
            </View>
            {inviteCode.expires_at && (
              <View className="flex-row justify-between mt-2">
                <Text className="text-slate-400 text-sm">Expires:</Text>
                <Text className="text-white font-semibold">
                  {new Date(inviteCode.expires_at).toLocaleDateString()}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Info Box */}
      <View className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-4">
        <Text className="text-blue-300 text-sm font-semibold mb-2">💡 How it works</Text>
        <Text className="text-blue-200 text-sm leading-5">
          When someone signs up using your invite code, they'll be added to your referral list.
          The more people you invite, the higher you'll rank on the leaderboard!
        </Text>
      </View>
    </View>
  );
}

interface ReferralsTabProps {
  referrals: UserReferralWithProfile[];
  onNavigateToUserProfile: (userId: string) => void;
}

function ReferralsTab({ referrals, onNavigateToUserProfile }: ReferralsTabProps) {
  return (
    <View>
      <Text className="text-xl font-bold text-white mb-2">
        People You Invited ({referrals.length})
      </Text>
      <Text className="text-slate-400 text-sm mb-6">
        Users who signed up with your invite code
      </Text>

      {referrals.length > 0 ? (
        referrals.map((referral) => (
          <TouchableOpacity
            key={referral.id}
            onPress={() => onNavigateToUserProfile(referral.invitee_id)}
            className="bg-slate-800 border border-slate-600 rounded-lg p-4 mb-3"
          >
            <View className="flex-row items-center">
              <Avatar
                avatarUrl={referral.invitee_profile?.avatar_url}
                displayName={referral.invitee_profile?.display_name || 'User'}
                size="sm"
                className="mr-3"
              />
              <View className="flex-1">
                <Text className="text-white font-semibold text-base">
                  {referral.invitee_profile?.display_name || 'User'}
                </Text>
                <Text className="text-slate-400 text-sm">
                  {referral.signup_completed_at
                    ? `Joined ${new Date(referral.signup_completed_at).toLocaleDateString()}`
                    : 'Invite pending'}
                </Text>
              </View>
              {referral.signup_completed_at && (
                <View className="bg-green-900/30 rounded-full px-3 py-1">
                  <Text className="text-green-400 text-xs font-semibold">Joined</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <View className="bg-slate-800 border border-slate-600 rounded-lg p-8 items-center">
          <Text className="text-slate-400 text-center text-base">
            No invites sent yet
          </Text>
          <Text className="text-slate-500 text-center text-sm mt-2">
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
  onNavigateToUserProfile: (userId: string) => void;
}

function LeaderboardTab({ topInviters, currentUserId, onNavigateToUserProfile }: LeaderboardTabProps) {
  return (
    <View>
      <Text className="text-xl font-bold text-white mb-2">Top Inviters</Text>
      <Text className="text-slate-400 text-sm mb-6">
        Users with the most successful invites
      </Text>

      {topInviters.length > 0 ? (
        topInviters.map((inviter, index) => {
          const isCurrentUser = inviter.user_id === currentUserId;
          const rankColors = ['text-yellow-400', 'text-slate-300', 'text-orange-600'];
          const rankColor = index < 3 ? rankColors[index] : 'text-slate-400';

          return (
            <TouchableOpacity
              key={inviter.user_id}
              onPress={() => onNavigateToUserProfile(inviter.user_id)}
              className={`bg-slate-800 border rounded-lg p-4 mb-3 ${
                isCurrentUser ? 'border-teal-500' : 'border-slate-600'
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
                    <Text className="text-white font-semibold text-base">
                      {inviter.display_name}
                    </Text>
                    {isCurrentUser && (
                      <View className="bg-teal-900/50 rounded-full px-2 py-0.5 ml-2">
                        <Text className="text-teal-400 text-xs font-semibold">You</Text>
                      </View>
                    )}
                  </View>
                  <Text className="text-slate-400 text-sm">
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
        <View className="bg-slate-800 border border-slate-600 rounded-lg p-8 items-center">
          <Text className="text-slate-400 text-center text-base">
            No inviters yet
          </Text>
          <Text className="text-slate-500 text-center text-sm mt-2">
            Be the first to invite friends to Pond!
          </Text>
        </View>
      )}
    </View>
  );
}
