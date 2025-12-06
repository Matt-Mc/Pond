import { supabase } from './supabase';
import { Notification, NotificationType, NotificationSettings } from '../types/database';

/**
 * Fetch all notifications for a user, ordered by newest first
 */
export async function getNotifications(userId: string): Promise<Notification[]> {
    const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching notifications:', error);
        return [];
    }

    return data || [];
}

/**
 * Get count of unread notifications
 */
export async function getUnreadCount(userId: string): Promise<number> {
    const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false);

    if (error) {
        console.error('Error fetching unread count:', error);
        return 0;
    }

    return count || 0;
}

/**
 * Mark a single notification as read
 */
export async function markAsRead(notificationId: string): Promise<boolean> {
    const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

    if (error) {
        console.error('Error marking notification as read:', error);
        return false;
    }

    return true;
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllAsRead(userId: string): Promise<boolean> {
    const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);

    if (error) {
        console.error('Error marking all notifications as read:', error);
        return false;
    }

    return true;
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string): Promise<boolean> {
    const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

    if (error) {
        console.error('Error deleting notification:', error);
        return false;
    }

    return true;
}

/**
 * Get user's notification settings
 */
export async function getNotificationSettings(userId: string): Promise<NotificationSettings | null> {
    const { data, error } = await supabase
        .from('profile_settings')
        .select('notifications_enabled, notify_friend_requests, notify_comments')
        .eq('user_id', userId)
        .single();

    if (error) {
        console.error('Error fetching notification settings:', error);
        return null;
    }

    return data;
}

/**
 * Update user's notification settings
 */
export async function updateNotificationSettings(
    userId: string,
    settings: Partial<NotificationSettings>
): Promise<boolean> {
    const { error } = await supabase
        .from('profile_settings')
        .update(settings)
        .eq('user_id', userId);

    if (error) {
        console.error('Error updating notification settings:', error);
        return false;
    }

    return true;
}
