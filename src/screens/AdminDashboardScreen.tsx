import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { isAdmin, fetchDashboardMetrics, DashboardMetrics } from '../lib/admin';
import LoadingFrog from '../components/LoadingFrog';

interface AdminDashboardScreenProps {
  onBack: () => void;
}

export default function AdminDashboardScreen({ onBack }: AdminDashboardScreenProps) {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState<boolean | null>(null);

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
      <View className="flex-1 bg-slate-900 items-center justify-center">
        <ActivityIndicator size="large" color="#14b8a6" />
        <Text className="text-slate-400 mt-4">Checking permissions...</Text>
      </View>
    );
  }

  // Check if user is admin
  if (!user || !isAdminUser) {
    return (
      <View className="flex-1 bg-slate-900 items-center justify-center">
        <Text className="text-slate-400 text-lg">Access Denied</Text>
        <Text className="text-slate-500 text-sm mt-2">Admin privileges required</Text>
        <TouchableOpacity onPress={onBack} className="mt-6 bg-slate-800 px-6 py-3 border border-slate-600">
          <Text className="text-teal-400">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      {/* Header */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-teal-400 text-lg mr-2">←</Text>
          <Text className="text-teal-400 text-base">Back</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#14b8a6"
          />
        }
      >
        <View className="w-full max-w-6xl mx-auto px-4 py-6">
          <Text className="text-3xl font-bold text-slate-100 mb-2">Admin Dashboard</Text>
          <Text className="text-slate-400 text-sm mb-8">Platform metrics and statistics</Text>

          {loading && !metrics ? (
            <View className="items-center justify-center py-20">
              <LoadingFrog message="Loading users..." />
              <Text className="text-slate-400 mt-4">Loading metrics...</Text>
            </View>
          ) : metrics ? (
            <View className="gap-6">
              {/* User Metrics */}
              <View className="bg-slate-800 border border-slate-600 p-6">
                <Text className="text-xl font-semibold text-slate-100 mb-4">User Metrics</Text>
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
              <View className="bg-slate-800 border border-slate-600 p-6">
                <Text className="text-xl font-semibold text-slate-100 mb-4">Post Metrics</Text>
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
              <View className="bg-slate-800 border border-slate-600 p-6">
                <Text className="text-xl font-semibold text-slate-100 mb-4">Reaction Metrics</Text>
                <View className="gap-4">
                  <MetricRow label="Total Reactions" value={metrics.reactions.total.toLocaleString()} />
                  <MetricRow
                    label="Reactions Today"
                    value={metrics.reactions.today.toLocaleString()}
                    trend={metrics.reactions.today > 0 ? 'up' : undefined}
                  />

                  {metrics.reactions.topEmojis.length > 0 && (
                    <View className="mt-4">
                      <Text className="text-slate-300 font-medium mb-3">Top Emojis</Text>
                      <View className="gap-2">
                        {metrics.reactions.topEmojis.map((item, index) => (
                          <View key={item.emoji} className="flex-row items-center justify-between bg-slate-900 p-3 border border-slate-700">
                            <View className="flex-row items-center gap-3">
                              <Text className="text-slate-500 text-sm w-6">#{index + 1}</Text>
                              <Text className="text-2xl">{item.emoji}</Text>
                            </View>
                            <Text className="text-teal-400 font-semibold">{item.count.toLocaleString()}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              </View>

              {/* Friendship Metrics */}
              <View className="bg-slate-800 border border-slate-600 p-6">
                <Text className="text-xl font-semibold text-slate-100 mb-4">Friendship Metrics</Text>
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
              <Text className="text-slate-500 text-sm text-center py-4">
                Last updated: {new Date().toLocaleString()}
              </Text>
            </View>
          ) : (
            <View className="items-center justify-center py-20">
              <Text className="text-slate-400">Failed to load metrics</Text>
              <TouchableOpacity onPress={loadMetrics} className="mt-4 bg-teal-600 px-6 py-3">
                <Text className="text-white font-semibold">Retry</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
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
    <View className="flex-row justify-between items-center py-2 border-b border-slate-700">
      <Text className="text-slate-300 text-base">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Text className="text-slate-100 text-lg font-semibold">{value}</Text>
        {trend === 'up' && <Text className="text-green-400 text-sm">↑</Text>}
        {trend === 'down' && <Text className="text-red-400 text-sm">↓</Text>}
      </View>
    </View>
  );
}
