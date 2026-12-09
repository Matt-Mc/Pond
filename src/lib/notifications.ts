import { supabase } from './supabase';
import { Notification } from '../types/database';

export async function getNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getUnreadCount(userId: string): Promise<number> {
  const { count, error } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false);
  if (error) console.error('Error fetching unread count:', error);
  return count || 0;
}

export async function markAsRead(id: string): Promise<boolean> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) console.error('Error marking notification as read:', error);
  return !error;
}

export async function markAllAsRead(userId: string): Promise<boolean> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
  if (error) console.error('Error marking all notifications as read:', error);
  return !error;
}

export async function deleteNotification(id: string): Promise<boolean> {
  const { error } = await supabase.from('notifications').delete().eq('id', id);
  if (error) console.error('Error deleting notification:', error);
  return !error;
}
