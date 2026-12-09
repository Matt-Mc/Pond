import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import LoadingFrog from '../components/LoadingFrog';
import { BackHeader } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { isAdmin, fetchDashboardMetrics, DashboardMetrics } from '../lib/admin';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="bg-pond-surface rounded-3xl p-6 shadow-soft border border-pond-sand/30">
    <Text className="text-2xl font-heading font-bold text-pond-text mb-4">{title}</Text>
    <View className="gap-4">{children}</View>
  </View>
);

const MetricRow = ({ label, value, up }: { label: string; value: number | string; up?: boolean }) => (
  <View className="flex-row justify-between items-center py-3 border-b border-pond-sand/50 last:border-0">
    <Text className="text-pond-subtext text-base font-body">{label}</Text>
    <View className="flex-row items-center gap-2">
      <Text className="text-pond-text text-lg font-body-semibold">{typeof value === 'number' ? value.toLocaleString() : value}</Text>
      {up && <Text className="text-pond-accent text-sm font-body">↑</Text>}
    </View>
  </View>
);

export default function AdminDashboardScreen({ navigation }: ScreenProps<'AdminDashboard'>) {
  const { user } = useAuth();
  const { palette } = usePondTheme();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [admin, setAdmin] = useState<boolean | null>(null);

  const loadMetrics = async () => { setLoading(true); setMetrics(await fetchDashboardMetrics()); setLoading(false); };

  useEffect(() => {
    if (!user) { setAdmin(false); return; }
    void isAdmin(user.id, user.email).then(setAdmin);
  }, [user]);
  useEffect(() => { if (admin) void loadMetrics(); }, [admin]);

  if (admin === null) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center">
        <ActivityIndicator size="large" color={palette.accent} />
        <Text className="text-pond-subtext mt-4 font-body">Checking permissions...</Text>
      </View>
    );
  }
  if (!user || !admin) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center px-6">
        <Text className="text-pond-text text-lg font-body-semibold">Access Denied</Text>
        <Text className="text-pond-subtext text-sm mt-2 font-body text-center">Admin privileges required</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mt-6 bg-pond-action px-6 py-3 rounded-full shadow-soft">
          <Text className="text-white font-body-medium">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Back" onBack={() => navigation.goBack()} />
      <PondScrollView className="flex-1" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await loadMetrics(); setRefreshing(false); }} tintColor={palette.accent} />}>
        <View className="w-full max-w-6xl mx-auto px-4 py-6">
          <Text className="text-3xl font-heading-bold text-pond-text mb-2">Admin Dashboard</Text>
          <Text className="text-pond-subtext text-sm mb-8 font-body">Platform metrics and statistics</Text>
          {loading && !metrics ? (
            <View className="items-center justify-center py-20">
              <LoadingFrog message="Loading metrics..." />
              <Text className="text-pond-subtext mt-4 font-body">Loading dashboard data...</Text>
            </View>
          ) : metrics ? (
            <View className="gap-6">
              <Card title="User Metrics">
                <MetricRow label="Total Users" value={metrics.users.total} />
                <MetricRow label="New Users (7 days)" value={metrics.users.newLast7Days} up={metrics.users.newLast7Days > 0} />
                <MetricRow label="New Users (30 days)" value={metrics.users.newLast30Days} up={metrics.users.newLast30Days > 0} />
              </Card>
              <Card title="Post Metrics">
                <MetricRow label="Total Posts" value={metrics.posts.total} />
                <MetricRow label="Posts Today" value={metrics.posts.today} up={metrics.posts.today > 0} />
                <MetricRow label="Posts This Week" value={metrics.posts.thisWeek} up={metrics.posts.thisWeek > 0} />
              </Card>
              <Card title="Reaction Metrics">
                <MetricRow label="Total Reactions" value={metrics.reactions.total} />
                <MetricRow label="Reactions Today" value={metrics.reactions.today} up={metrics.reactions.today > 0} />
                {metrics.reactions.topEmojis.length > 0 && (
                  <View className="mt-4">
                    <Text className="text-pond-text font-body-semibold mb-3">Top Emojis</Text>
                    <View className="gap-2">
                      {metrics.reactions.topEmojis.map((item, i) => (
                        <View key={item.emoji} className="flex-row items-center justify-between bg-pond-page p-3 rounded-2xl border border-pond-sand">
                          <View className="flex-row items-center gap-3">
                            <Text className="text-pond-subtext text-sm font-body w-6">#{i + 1}</Text>
                            <Text className="text-2xl">{item.emoji}</Text>
                          </View>
                          <Text className="text-pond-accent font-body-semibold">{item.count.toLocaleString()}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </Card>
              <Card title="Friendship Metrics">
                <MetricRow label="Total Friendships" value={metrics.friendships.total} />
                <MetricRow label="Pending Requests" value={metrics.friendships.pending} />
                <MetricRow label="Avg Friends per User" value={String(metrics.friendships.avgPerUser)} />
              </Card>
              <Text className="text-pond-subtext text-sm text-center py-4 font-body">Last updated: {new Date().toLocaleString()}</Text>
            </View>
          ) : (
            <View className="items-center justify-center py-20">
              <Text className="text-pond-subtext font-body">Failed to load metrics</Text>
              <TouchableOpacity onPress={loadMetrics} className="mt-4 bg-pond-action px-6 py-3 rounded-full shadow-soft"><Text className="text-white font-body-semibold">Retry</Text></TouchableOpacity>
            </View>
          )}
        </View>
      </PondScrollView>
    </PondScreen>
  );
}