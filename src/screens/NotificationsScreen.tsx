import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, RefreshControl } from 'react-native';
import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import LoadingFrog from '../components/LoadingFrog';
import { useAuth } from '../lib/AuthContext';
import { getNotifications, markAsRead, markAllAsRead, deleteNotification } from '../lib/notifications';
import { Notification } from '../types/database';
import { useToast } from '../lib/ToastContext';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const META: Record<string, { label: string; icon: string; chip: string; chipText: string }> = {
  friend_request_received: { label: 'Request', icon: '👋', chip: 'bg-pond-info-light', chipText: 'text-pond-info' },
  friend_request_accepted: { label: 'Accepted', icon: '✅', chip: 'bg-pond-success-light', chipText: 'text-pond-success' },
  comment: { label: 'Comment', icon: '💬', chip: 'bg-pond-warm-light', chipText: 'text-pond-accent' },
};
const DEFAULT_META = { label: 'Update', icon: '📢', chip: 'bg-pond-sand/20', chipText: 'text-pond-subtext' };

function formatRelativeTime(createdAt: string) {
  const ts = new Date(createdAt), ms = Date.now() - ts.getTime();
  if (Number.isNaN(ts.getTime()) || ms < 0) return '';
  const mins = Math.floor(ms / 60_000), hrs = Math.floor(mins / 60), days = Math.floor(hrs / 24);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m`;
  if (hrs < 24) return `${hrs}h`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;
  return ts.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function NotificationsScreen({ navigation }: ScreenProps<'Notifications'>) {
  const { user } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoadError(false);
    try { setNotifications(await getNotifications(user.id)); }
    catch (e) { setLoadError(true); console.error('Error loading notifications:', e); toast.showError('Failed to load notifications'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [user?.id, toast]);

  useEffect(() => { void loadNotifications(); }, [loadNotifications]);
  const handleRefresh = () => { setRefreshing(true); void loadNotifications(); };

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    setMarkingRead(true);
    try {
      if (await markAllAsRead(user.id)) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        toast.showSuccess('All notifications marked as read');
      } else toast.showError('Failed to mark all as read');
    } catch (e) { console.error('Error marking all read:', e); }
    finally { setMarkingRead(false); }
  };

  const handlePress = (n: Notification) => {
    if (!n.is_read) {
      void markAsRead(n.id).then(ok => ok && setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, is_read: true } : x)));
    }
    if (n.type === 'comment' && n.data?.post_id) navigation.navigate('Post', { postId: n.data.post_id });
    else if (n.type === 'friend_request_received' || n.type === 'friend_request_accepted') navigation.navigate('FriendRequests');
  };

  const handleDelete = async (id: string) => {
    try {
      if (await deleteNotification(id)) setNotifications(prev => prev.filter(n => n.id !== id));
      else toast.showError('Failed to delete notification');
    } catch (e) { console.error('Error deleting notification:', e); }
  };

  const unread = notifications.filter(n => !n.is_read);
  const read = notifications.filter(n => n.is_read);
  const sections = [
    unread.length ? { key: 'unread', title: 'Unread', items: unread } : null,
    read.length ? { key: 'read', title: unread.length ? 'Earlier' : 'Recent', items: read } : null,
  ].filter(Boolean) as { key: string; title: string; items: Notification[] }[];

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4 flex-row items-center">
        <TouchableOpacity onPress={() => navigation.goBack()} className="min-w-[72px] flex-row items-center">
          <Text className="text-pond-on-header text-lg mr-2">←</Text>
          <Text className="text-pond-on-header text-base">Back</Text>
        </TouchableOpacity>
        <View className="flex-1 items-center"><Text className="text-pond-on-header font-heading font-bold text-2xl">Notifications</Text></View>
        <View className="min-w-[72px]" />
      </View>

      {loadError && <RequestNotice message="Notifications could not be loaded. Please try again." onRetry={handleRefresh} busy={refreshing} />}
      {loading ? (
        <View className="flex-1 justify-center items-center"><LoadingFrog size={40} showQuote /></View>
      ) : loadError && !notifications.length ? null : (
        <PondScrollView className="flex-1" contentContainerStyle={{ alignItems: 'center', paddingBottom: 24, flexGrow: 1 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={palette.accent} />}>
          {!notifications.length ? (
            <View className="flex-1 w-full max-w-2xl justify-center items-center px-6 py-20">
              <View className="w-full rounded-3xl border border-pond-sand/40 bg-pond-surface px-6 py-10 items-center">
                <Text className="text-4xl mb-4">📭</Text>
                <Text className="text-pond-text text-2xl font-heading font-medium mb-2 text-center">All caught up!</Text>
                <Text className="text-pond-subtext text-center">You have no notifications at the moment.</Text>
              </View>
            </View>
          ) : (
            <View className="w-full max-w-2xl px-4 pt-4">
              <View className="mb-5 rounded-3xl border border-pond-sand/50 bg-pond-surface px-4 py-4 flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-[11px] font-semibold uppercase text-pond-subtext">Inbox</Text>
                  <Text className="mt-1 text-2xl font-heading font-bold text-pond-text">{unread.length ? `${unread.length} unread` : 'All caught up'}</Text>
                  <Text className="mt-1 text-sm text-pond-subtext">{notifications.length} notification{notifications.length === 1 ? '' : 's'}, newest first.</Text>
                </View>
                <TouchableOpacity onPress={handleMarkAllRead} disabled={markingRead || !unread.length} className={`rounded-full px-4 py-2 ${unread.length ? 'bg-pond-action' : 'bg-pond-sand/20 opacity-50'}`}>
                  <Text className={`text-xs font-semibold ${unread.length ? 'text-white' : 'text-pond-subtext'}`}>{markingRead ? 'Updating...' : 'Mark all read'}</Text>
                </TouchableOpacity>
              </View>

              {sections.map(sec => (
                <View key={sec.key} className="mb-5">
                  <View className="mb-2 flex-row items-center justify-between px-1">
                    <Text className="text-[11px] font-semibold uppercase text-pond-subtext">{sec.title}</Text>
                    <Text className="text-[11px] text-pond-subtext/80">{sec.items.length}</Text>
                  </View>
                  <View className="overflow-hidden rounded-3xl border border-pond-sand/40 bg-pond-surface">
                    {sec.items.map((n, i) => {
                      const m = META[n.type] || DEFAULT_META;
                      const preview = !n.is_read && n.body && n.body.trim() !== n.title.trim() ? n.body.trim() : '';
                      return (
                        <View key={n.id} className={`flex-row items-start px-4 py-3 ${i < sec.items.length - 1 ? 'border-b border-pond-sand/20' : ''}`}>
                          <TouchableOpacity className="flex-1 flex-row items-start" onPress={() => handlePress(n)} activeOpacity={0.85}>
                            <View className={`mr-3 h-10 w-10 items-center justify-center rounded-2xl ${m.chip}`}><Text className="text-base">{m.icon}</Text></View>
                            <View className="flex-1 pr-2">
                              <View className="mb-1 flex-row items-center">
                                <View className={`rounded-full px-2 py-1 ${m.chip}`}><Text className={`text-[10px] font-semibold uppercase ${m.chipText}`}>{m.label}</Text></View>
                                {!n.is_read && <View className="ml-2 h-2 w-2 rounded-full bg-pond-action" />}
                                <Text className="ml-auto text-[11px] text-pond-subtext">{formatRelativeTime(n.created_at)}</Text>
                              </View>
                              <Text className={`text-sm text-pond-text ${n.is_read ? 'font-medium' : 'font-semibold'}`} numberOfLines={1}>{n.title}</Text>
                              {preview ? <Text className="mt-0.5 text-xs leading-4 text-pond-subtext" numberOfLines={1}>{preview}</Text> : null}
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => void handleDelete(n.id)} className="ml-2 rounded-full bg-pond-page-soft px-2.5 py-2" activeOpacity={0.8}>
                            <Text className="text-[11px] text-pond-subtext">✕</Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}
        </PondScrollView>
      )}
    </PondScreen>
  );
}
