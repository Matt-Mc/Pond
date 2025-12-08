import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { getNotifications, markAsRead, markAllAsRead, deleteNotification } from '../lib/notifications';
import { Notification } from '../types/database';
import { useToast } from '../lib/ToastContext';
import Avatar from '../components/Avatar';
import LoadingFrog from '../components/LoadingFrog';

interface NotificationsScreenProps {
    onBack: () => void;
    onNavigateToFriendRequests: () => void;
    onNavigateToPost: (postId: string) => void;
}

export default function NotificationsScreen({
    onBack,
    onNavigateToFriendRequests,
    onNavigateToPost
}: NotificationsScreenProps) {
    const { user } = useAuth();
    const toast = useToast();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [markingRead, setMarkingRead] = useState(false);

    const loadNotifications = useCallback(async () => {
        if (!user?.id) return;
        try {
            const data = await getNotifications(user.id);
            setNotifications(data);
        } catch (error) {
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
                onNavigateToFriendRequests();
                break;
            case 'friend_request_accepted':
                // Perhaps go to profile of friend? For now, nothing or friend list.
                // Let's go to friend requests screen where they can see list or maybe we need a friend list nav
                // For simple flow, let's just go to friend requests or do nothing specific if we don't have friend profile nav handy
                // Actually, friend requests screen is fine, or maybe we just stay here. 
                // Let's assume we can navigate to their profile if we had that prop, but we only have post and request nav props.
                // Let's go to friend requests screen as a catch-all for friend stuff for now.
                onNavigateToFriendRequests();
                break;
            case 'comment':
                if (notification.data?.post_id) {
                    onNavigateToPost(notification.data.post_id);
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

    const getIconForType = (type: string) => {
        switch (type) {
            case 'friend_request_received': return '👋';
            case 'friend_request_accepted': return '✅';
            case 'comment': return '💬';
            default: return '📢';
        }
    };

    const Container = Platform.OS === 'web' ? View : SafeAreaView;

    return (
        <Container className="flex-1 bg-pond-page">
            {/* Header */}
            <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4 flex-row items-center">
                <TouchableOpacity onPress={onBack} className="flex-row items-center flex-1">
                    <Text className="text-pond-accent text-lg mr-2">←</Text>
                    <Text className="text-pond-accent text-base">Back</Text>
                </TouchableOpacity>

                <View className="flex-[2] items-center">
                    <Text className="text-pond-text font-serif font-bold text-lg">Notifications</Text>
                </View>

                <View className="flex-1 items-end">
                    <TouchableOpacity
                        onPress={handleMarkAllRead}
                        disabled={markingRead || notifications.every(n => n.is_read)}
                        className={`px-2 py-1 rounded ${notifications.some(n => !n.is_read) ? 'bg-pond-sand/20' : 'opacity-50'}`}
                    >
                        <Text className="text-pond-accent text-xs font-medium">Mark all read</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {loading ? (
                <View className="flex-1 justify-center items-center">
                    <LoadingFrog size={40} showQuote={true} />
                </View>
            ) : (
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ alignItems: 'center' }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#3A6B58" />
                    }
                >
                    {notifications.length === 0 ? (
                        <View className="flex-1 justify-center items-center py-20 px-6">
                            <Text className="text-4xl mb-4">📭</Text>
                            <Text className="text-pond-text text-xl font-serif font-medium mb-2 text-center">
                                All caught up!
                            </Text>
                            <Text className="text-pond-subtext text-center">
                                You have no notifications at the moment.
                            </Text>
                        </View>
                    ) : (
                        <View className="w-full max-w-2xl pb-6">
                            {notifications.map((notification) => (
                                <View
                                    key={notification.id}
                                    className={`border-b border-pond-sand/10 px-4 py-3 flex-row ${notification.is_read ? 'bg-pond-page' : 'bg-pond-surface/30'}`}
                                >
                                    {/* Icon */}
                                    <View className="mr-3 pt-1">
                                        <View className={`w-8 h-8 rounded-full items-center justify-center ${notification.is_read ? 'bg-pond-sand/10' : 'bg-pond-sand/20'}`}>
                                            <Text className="text-base">{getIconForType(notification.type)}</Text>
                                        </View>
                                    </View>

                                    {/* Content */}
                                    <TouchableOpacity
                                        className="flex-1 mr-2"
                                        onPress={() => handleNotificationPress(notification)}
                                    >
                                        <Text className={`text-sm mb-0.5 text-pond-text ${notification.is_read ? '' : 'font-semibold'}`}>
                                            {notification.title}
                                        </Text>
                                        <Text className="text-pond-subtext text-xs mb-1 leading-tight" numberOfLines={2}>
                                            {notification.body}
                                        </Text>
                                        <Text className="text-[10px] text-pond-subtext/70">
                                            {new Date(notification.created_at).toLocaleDateString()} at {new Date(notification.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </Text>
                                    </TouchableOpacity>

                                    {/* Delete Action */}
                                    <TouchableOpacity
                                        onPress={() => handleDelete(notification.id)}
                                        className="pt-1 px-1 opacity-60"
                                    >
                                        <Text className="text-pond-subtext text-xs">✕</Text>
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>
                    )}
                </ScrollView>
            )}
        </Container>
    );
}
