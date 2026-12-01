import RequestNotice from '../components/RequestNotice';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { getNotifications, markAsRead, markAllAsRead, deleteNotification } from '../lib/notifications';
import { Notification } from '../types/database';
import { useToast } from '../lib/ToastContext';
import LoadingFrog from '../components/LoadingFrog';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

type NotificationSection = {
    key: 'unread' | 'read';
    title: string;
    items: Notification[];
};

function formatRelativeTime(createdAt: string) {
    const timestamp = new Date(createdAt);
    const ms = Date.now() - timestamp.getTime();

    if (Number.isNaN(timestamp.getTime()) || ms < 0) {
        return '';
    }

    const minutes = Math.floor(ms / (1000 * 60));
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));

    if (minutes < 1) {
        return 'Just now';
    }

    if (minutes < 60) {
        return `${minutes}m`;
    }

    if (hours < 24) {
        return `${hours}h`;
    }

    if (days === 1) {
        return 'Yesterday';
    }

    if (days < 7) {
        return `${days}d`;
    }

    return timestamp.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getTypeLabel(type: Notification['type']) {
    switch (type) {
        case 'friend_request_received':
            return 'Request';
        case 'friend_request_accepted':
            return 'Accepted';
        case 'comment':
            return 'Comment';
        default:
            return 'Update';
    }
}

function getNotificationPalette(type: Notification['type']) {
    switch (type) {
        case 'friend_request_received':
            return {
                chip: 'bg-pond-info-light',
                chipText: 'text-pond-info',
                icon: 'bg-pond-info-light',
            };
        case 'friend_request_accepted':
            return {
                chip: 'bg-pond-success-light',
                chipText: 'text-pond-success',
                icon: 'bg-pond-success-light',
            };
        case 'comment':
            return {
                chip: 'bg-pond-warm-light',
                chipText: 'text-pond-accent',
                icon: 'bg-pond-warm-light',
            };
        default:
            return {
                chip: 'bg-pond-sand/20',
                chipText: 'text-pond-subtext',
                icon: 'bg-pond-sand/20',
            };
    }
}

function getPreviewText(notification: Notification) {
    if (!notification.body) {
        return '';
    }

    const title = notification.title.trim();
    const body = notification.body.trim();

    return body === title ? '' : body;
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
        try {
            const data = await getNotifications(user.id);
            setNotifications(data);
        } catch (error) {
            setLoadError(true);
            console.error('Error loading notifications:', error);
            toast.showError('Failed to load notifications');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user?.id, toast]);

    useEffect(() => {
        loadNotifications();
    }, [loadNotifications]);

    const handleRefresh = () => {
        setRefreshing(true);
        loadNotifications();
    };

    const handleMarkAllRead = async () => {
        if (!user?.id) return;
        setMarkingRead(true);
        try {
            const success = await markAllAsRead(user.id);
            if (success) {
                setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
                toast.showSuccess('All notifications marked as read');
            } else {
                toast.showError('Failed to mark all as read');
            }
        } catch (error) {
            console.error('Error marking all read:', error);
        } finally {
            setMarkingRead(false);
        }
    };

    const handleNotificationPress = async (notification: Notification) => {
        // Mark as read if not already
        if (!notification.is_read) {
            markAsRead(notification.id).then(success => {
                if (success) {
                    setNotifications(prev =>
                        prev.map(n => n.id === notification.id ? { ...n, is_read: true } : n)
                    );
                }
            });
        }

        // Navigate based on type
        switch (notification.type) {
            case 'friend_request_received':
                navigation.navigate('FriendRequests');
                break;
            case 'friend_request_accepted':
                // Perhaps go to profile of friend? For now, nothing or friend list.
                // Let's go to friend requests screen where they can see list or maybe we need a friend list nav
                // For simple flow, let's just go to friend requests or do nothing specific if we don't have friend profile nav handy
                // Actually, friend requests screen is fine, or maybe we just stay here. 
                // Let's assume we can navigate to their profile if we had that prop, but we only have post and request nav props.
                // Let's go to friend requests screen as a catch-all for friend stuff for now.
                navigation.navigate('FriendRequests');
                break;
            case 'comment':
                if (notification.data?.post_id) {
                    navigation.navigate('Post', { postId: notification.data.post_id });
                }
                break;
        }
    };

    const handleDelete = async (id: string) => {
        try {
            const success = await deleteNotification(id);
            if (success) {
                setNotifications(prev => prev.filter(n => n.id !== id));
            } else {
                toast.showError('Failed to delete notification');
            }
        } catch (error) {
            console.error('Error deleting notification:', error);
        }
    };

    const getIconForType = (type: Notification['type']) => {
        switch (type) {
            case 'friend_request_received': return '👋';
            case 'friend_request_accepted': return '✅';
            case 'comment': return '💬';
            default: return '📢';
        }
    };

    const Container = PondScreen;
    const unreadNotifications = notifications.filter((notification) => !notification.is_read);
    const readNotifications = notifications.filter((notification) => notification.is_read);
    const unreadCount = unreadNotifications.length;
    const sections: NotificationSection[] = [];

    if (unreadNotifications.length > 0) {
        sections.push({
            key: 'unread',
            title: 'Unread',
            items: unreadNotifications,
        });
    }

    if (readNotifications.length > 0) {
        sections.push({
            key: 'read',
            title: unreadNotifications.length > 0 ? 'Earlier' : 'Recent',
            items: readNotifications,
        });
    }

    return (
        <Container className="flex-1 bg-pond-page">
            {/* Header */}
            <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4 flex-row items-center">
                <TouchableOpacity onPress={() => navigation.goBack()} className="min-w-[72px] flex-row items-center">
                    <Text className="text-pond-on-header text-lg mr-2">←</Text>
                    <Text className="text-pond-on-header text-base">Back</Text>
                </TouchableOpacity>

                <View className="flex-1 items-center">
                    <Text className="text-pond-on-header font-heading font-bold text-2xl">Notifications</Text>
                </View>

                <View className="min-w-[72px]" />
            </View>

            {loadError && <RequestNotice message="Notifications could not be loaded. Please try again." onRetry={handleRefresh} busy={refreshing} />}
            {loading ? (
                <View className="flex-1 justify-center items-center">
                    <LoadingFrog size={40} showQuote={true} />
                </View>
            ) : loadError && notifications.length === 0 ? null : (
                <PondScrollView
                    className="flex-1"
                    contentContainerStyle={{ alignItems: 'center', paddingBottom: 24, flexGrow: 1 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={palette.accent} />
                    }
                >
                    {notifications.length === 0 ? (
                        <View className="flex-1 w-full max-w-2xl justify-center items-center px-6 py-20">
                            <View className="w-full rounded-3xl border border-pond-sand/40 bg-pond-surface px-6 py-10 items-center">
                                <Text className="text-4xl mb-4">📭</Text>
                                <Text className="text-pond-text text-2xl font-heading font-medium mb-2 text-center">
                                    All caught up!
                                </Text>
                                <Text className="text-pond-subtext text-center">
                                    You have no notifications at the moment.
                                </Text>
                            </View>
                        </View>
                    ) : (
                        <View className="w-full max-w-2xl px-4 pt-4">
                            <View className="mb-5 rounded-3xl border border-pond-sand/50 bg-pond-surface px-4 py-4">
                                <View className="flex-row items-center justify-between">
                                    <View className="flex-1 pr-3">
                                        <Text className="text-[11px] font-semibold uppercase text-pond-subtext">
                                            Inbox
                                        </Text>
                                        <Text className="mt-1 text-2xl font-heading font-bold text-pond-text">
                                            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                                        </Text>
                                        <Text className="mt-1 text-sm text-pond-subtext">
                                            {notifications.length} notification{notifications.length === 1 ? '' : 's'}, newest first.
                                        </Text>
                                    </View>

                                    <TouchableOpacity
                                        onPress={handleMarkAllRead}
                                        disabled={markingRead || unreadCount === 0}
                                        className={`rounded-full px-4 py-2 ${unreadCount > 0 ? 'bg-pond-action' : 'bg-pond-sand/20 opacity-50'}`}
                                    >
                                        <Text className={`text-xs font-semibold ${unreadCount > 0 ? 'text-white' : 'text-pond-subtext'}`}>
                                            {markingRead ? 'Updating...' : 'Mark all read'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {sections.map((section) => (
                                <View key={section.key} className="mb-5">
                                    <View className="mb-2 flex-row items-center justify-between px-1">
                                        <Text className="text-[11px] font-semibold uppercase text-pond-subtext">
                                            {section.title}
                                        </Text>
                                        <Text className="text-[11px] text-pond-subtext/80">
                                            {section.items.length}
                                        </Text>
                                    </View>

                                    <View className="overflow-hidden rounded-3xl border border-pond-sand/40 bg-pond-surface">
                                        {section.items.map((notification, index) => {
                                            const palette = getNotificationPalette(notification.type);
                                            const previewText = notification.is_read ? '' : getPreviewText(notification);

                                            return (
                                                <View
                                                    key={notification.id}
                                                    className={`flex-row items-start px-4 py-3 ${index < section.items.length - 1 ? 'border-b border-pond-sand/20' : ''}`}
                                                >
                                                    <TouchableOpacity
                                                        className="flex-1 flex-row items-start"
                                                        onPress={() => handleNotificationPress(notification)}
                                                        activeOpacity={0.85}
                                                    >
                                                        <View className={`mr-3 h-10 w-10 items-center justify-center rounded-2xl ${palette.icon}`}>
                                                            <Text className="text-base">{getIconForType(notification.type)}</Text>
                                                        </View>

                                                        <View className="flex-1 pr-2">
                                                            <View className="mb-1 flex-row items-center">
                                                                <View className={`rounded-full px-2 py-1 ${palette.chip}`}>
                                                                    <Text className={`text-[10px] font-semibold uppercase ${palette.chipText}`}>
                                                                        {getTypeLabel(notification.type)}
                                                                    </Text>
                                                                </View>

                                                                {!notification.is_read && (
                                                                    <View className="ml-2 h-2 w-2 rounded-full bg-pond-action" />
                                                                )}

                                                                <Text className="ml-auto text-[11px] text-pond-subtext">
                                                                    {formatRelativeTime(notification.created_at)}
                                                                </Text>
                                                            </View>

                                                            <Text
                                                                className={`text-sm text-pond-text ${notification.is_read ? 'font-medium' : 'font-semibold'}`}
                                                                numberOfLines={1}
                                                            >
                                                                {notification.title}
                                                            </Text>

                                                            {previewText ? (
                                                                <Text
                                                                    className="mt-0.5 text-xs leading-4 text-pond-subtext"
                                                                    numberOfLines={1}
                                                                >
                                                                    {previewText}
                                                                </Text>
                                                            ) : null}
                                                        </View>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        onPress={() => handleDelete(notification.id)}
                                                        className="ml-2 rounded-full bg-pond-page-soft px-2.5 py-2"
                                                        activeOpacity={0.8}
                                                    >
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
        </Container>
    );
}
