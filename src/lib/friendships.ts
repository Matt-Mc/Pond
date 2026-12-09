import { supabase } from './supabase';

export const FROG_ID = 'ad792795-cb5f-4fc9-8244-45d379db32f6';
export type FriendshipStatus = 'none' | 'pending' | 'accepted';

export async function getFriendsCount(userId: string): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('count_user_friends', { target_user_id: userId });
    if (error) { console.error('Error fetching friends count:', error); return 0; }
    return data || 0;
  } catch (e) { console.error('Error fetching friends count:', e); return 0; }
}

export async function checkFriendshipStatus(currentUserId: string, targetUserId: string): Promise<{
  status: FriendshipStatus; direction: 'sent' | 'received' | null; friendshipId: string | null;
}> {
  try {
    const { data, error } = await supabase.from('friendships').select('*')
      .or(`and(user_id_1.eq.${currentUserId},user_id_2.eq.${targetUserId}),and(user_id_1.eq.${targetUserId},user_id_2.eq.${currentUserId})`)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { status: 'none', direction: null, friendshipId: null };
    const direction = data.status === 'pending'
      ? ((data.requester_id || data.user_id_1) === currentUserId ? 'sent' : 'received')
      : null;
    return { status: data.status, direction, friendshipId: data.id };
  } catch (e) {
    console.error('Error checking friendship status:', e);
    return { status: 'none', direction: null, friendshipId: null };
  }
}

export async function sendFriendRequest(currentUserId: string, targetUserId: string): Promise<boolean> {
  if (currentUserId === targetUserId) return false;
  const [user_id_1, user_id_2] = [currentUserId, targetUserId].sort();
  const { error } = await supabase.from('friendships').insert({ user_id_1, user_id_2, requester_id: currentUserId, status: 'pending' });
  if (error) console.error('Error sending friend request:', error);
  return !error;
}

export async function cancelFriendRequest(friendshipId: string): Promise<boolean> {
  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId).select('id').single();
  if (error) console.error('Error cancelling friend request:', error);
  return !error;
}

export async function acceptFriendRequest(friendshipId: string): Promise<boolean> {
  const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId).select('id').single();
  if (error) console.error('Error accepting friend request:', error);
  return !error;
}

export const removeFriend = cancelFriendRequest;
