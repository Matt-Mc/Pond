import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { isAdmin, fetchDashboardMetrics, DashboardMetrics } from '../lib/admin';
import LoadingFrog from '../components/LoadingFrog';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function AdminDashboardScreen({ navigation }: ScreenProps<'AdminDashboard'>) {
  const { user } = useAuth();
  const { palette } = usePondTheme();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState<boolean | null>(null);

  const onBack = () => navigation.goBack();

  useEffect(() => {
    checkAdminStatus();
  }, [user]);

  useEffect(() => {
    if (isAdminUser) {
      loadMetrics();
    }
  }, [isAdminUser]);

  const checkAdminStatus = async () => {
    if (!user) {
      setIsAdminUser(false);
      return;
    }
    const adminStatus = await isAdmin(user.id, user.email);
    setIsAdminUser(adminStatus);
  };

  const loadMetrics = async () => {
    setLoading(true);
    const data = await fetchDashboardMetrics();
    setMetrics(data);
    setLoading(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMetrics();
    setRefreshing(false);
  };

  // Loading admin status check
  if (isAdminUser === null) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center">
        <ActivityIndicator size="large" color={palette.accent} />
        <Text className="text-pond-subtext mt-4 font-body">Checking permissions...</Text>
      </View>
    );
  }

  // Check if user is admin
  if (!user || !isAdminUser) {
    return (
      <View className="flex-1 bg-pond-page items-center justify-center px-6">
        <Text className="text-pond-text text-lg font-body-semibold">Access Denied</Text>
        <Text className="text-pond-subtext text-sm mt-2 font-body text-center">Admin privileges required</Text>
        <TouchableOpacity onPress={onBack} className="mt-6 bg-pond-action px-6 py-3 rounded-full shadow-soft">
          <Text className="text-white font-body-medium">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const Container = PondScreen;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header */}
      <View className="bg-pond-surface/95 border-b border-pond-sand py-3 px-4 backdrop-blur-md">
        <TouchableOpacity accessibilityRole="button" onPress={onBack} className="flex-row items-center min-h-[44px]">
          <Text className="text-pond-accent text-lg mr-2 font-body">←</Text>
          <Text className="text-pond-accent text-base font-body-medium">Back</Text>
        </TouchableOpacity>
      </View>

      <PondScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={palette.accent}
          />
        }
      >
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
              {/* User Metrics */}
              <View className="bg-pond-surface rounded-3xl p-6 shadow-soft border border-pond-sand/30">
                <Text className="text-2xl font-heading font-bold text-pond-text mb-4">User Metrics</Text>
                <View className="gap-4">
                  <MetricRow label="Total Users" value={metrics.users.total.toLocaleString()} />
                  <MetricRow
                    label="New Users (7 days)"
                    value={metrics.users.newLast7Days.toLocaleString()}
                    trend={metrics.users.newLast7Days > 0 ? 'up' : undefined}
                  />
                  <MetricRow
                    label="New Users (30 days)"
                    value={metrics.users.newLast30Days.toLocaleString()}
                    trend={metrics.users.newLast30Days > 0 ? 'up' : undefined}
                  />
                </View>
              </View>

              {/* Post Metrics */}
              <View className="bg-pond-surface rounded-3xl p-6 shadow-soft border border-pond-sand/30">
                <Text className="text-2xl font-heading-bold text-pond-text mb-4">Post Metrics</Text>
                <View className="gap-4">
                  <MetricRow label="Total Posts" value={metrics.posts.total.toLocaleString()} />
                  <MetricRow
                    label="Posts Today"
                    value={metrics.posts.today.toLocaleString()}
                    trend={metrics.posts.today > 0 ? 'up' : undefined}
                  />
                  <MetricRow
                    label="Posts This Week"
                    value={metrics.posts.thisWeek.toLocaleString()}
                    trend={metrics.posts.thisWeek > 0 ? 'up' : undefined}
                  />
                </View>
              </View>

              {/* Reaction Metrics */}
              <View className="bg-pond-surface rounded-3xl p-6 shadow-soft border border-pond-sand/30">
                <Text className="text-2xl font-heading-bold text-pond-text mb-4">Reaction Metrics</Text>
                <View className="gap-4">
                  <MetricRow label="Total Reactions" value={metrics.reactions.total.toLocaleString()} />
                  <MetricRow
                    label="Reactions Today"
                    value={metrics.reactions.today.toLocaleString()}
                    trend={metrics.reactions.today > 0 ? 'up' : undefined}
                  />

                  {metrics.reactions.topEmojis.length > 0 && (
                    <View className="mt-4">
                      <Text className="text-pond-text font-body-semibold mb-3">Top Emojis</Text>
                      <View className="gap-2">
                        {metrics.reactions.topEmojis.map((item, index) => (
                          <View key={item.emoji} className="flex-row items-center justify-between bg-pond-page p-3 rounded-2xl border border-pond-sand">
                            <View className="flex-row items-center gap-3">
                              <Text className="text-pond-subtext text-sm font-body w-6">#{index + 1}</Text>
                              <Text className="text-2xl">{item.emoji}</Text>
                            </View>
                            <Text className="text-pond-accent font-body-semibold">{item.count.toLocaleString()}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              </View>

              {/* Friendship Metrics */}
              <View className="bg-pond-surface rounded-3xl p-6 shadow-soft border border-pond-sand/30">
                <Text className="text-2xl font-heading-bold text-pond-text mb-4">Friendship Metrics</Text>
                <View className="gap-4">
                  <MetricRow label="Total Friendships" value={metrics.friendships.total.toLocaleString()} />
                  <MetricRow
                    label="Pending Requests"
                    value={metrics.friendships.pending.toLocaleString()}
                  />
                  <MetricRow
                    label="Avg Friends per User"
                    value={metrics.friendships.avgPerUser.toString()}
                  />
                </View>
              </View>

              {/* Last Updated */}
              <Text className="text-pond-subtext text-sm text-center py-4 font-body">
                Last updated: {new Date().toLocaleString()}
              </Text>
            </View>
          ) : (
            <View className="items-center justify-center py-20">
              <Text className="text-pond-subtext font-body">Failed to load metrics</Text>
              <TouchableOpacity onPress={loadMetrics} className="mt-4 bg-pond-action px-6 py-3 rounded-full shadow-soft">
                <Text className="text-white font-body-semibold">Retry</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </PondScrollView>
    </Container>
  );
}

interface MetricRowProps {
  label: string;
  value: string;
  trend?: 'up' | 'down';
}

function MetricRow({ label, value, trend }: MetricRowProps) {
  return (
    <View className="flex-row justify-between items-center py-3 border-b border-pond-sand/50 last:border-0">
      <Text className="text-pond-subtext text-base font-body">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Text className="text-pond-text text-lg font-body-semibold">{value}</Text>
        {trend === 'up' && <Text className="text-pond-accent text-sm font-body">↑</Text>}
        {trend === 'down' && <Text className="text-pond-danger text-sm font-body">↓</Text>}
      </View>
    </View>
  );
}
