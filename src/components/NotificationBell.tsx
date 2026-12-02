import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { getUnreadCount } from '../lib/notifications';
import { Pressable } from '../../components/ui/pressable';

interface NotificationBellProps {
    onPress: () => void;
    className?: string; // Add className prop for nativewind support
}

export default function NotificationBell({ onPress, className }: NotificationBellProps) {
    const { user } = useAuth();
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        if (!user?.id) return;

        // Initial fetch
        fetchUnreadCount();

        // Subscribe to changes in notifications table
        const subscription = supabase
            .channel('notifications_count')
            .on(
                'postgres_changes',
                {
                    event: '*', // Listen for all events (INSERT, UPDATE, DELETE)
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${user.id}`,
                },
                () => {
                    // Whenever a change happens, refetch the count
                    fetchUnreadCount();
                }
            )
            .subscribe();

        return () => {
            subscription.unsubscribe();
        };
    }, [user?.id]);

    const fetchUnreadCount = async () => {
        if (!user?.id) return;
        const count = await getUnreadCount(user.id);
        setUnreadCount(count);
    };
    return (
        <Pressable accessibilityLabel="Notifications" onPress={onPress} className={`relative p-2 ${className || ''}`}>
            {/* Bell Icon (Text for now, could be SVG) */}
            <Text className="text-2xl text-pond-on-header">🔔</Text>

            {/* Unread Badge */}
            {unreadCount > 0 && (
                <View className="absolute top-0 right-0 bg-pond-surface rounded-full w-5 h-5 items-center justify-center border-2 border-pond-on-header">
                    <Text className="text-pond-text text-[10px] font-heading font-medium">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </Text>
                </View>
            )}
        </Pressable>
    );
}
