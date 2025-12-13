import { supabase } from './supabase';

export type FriendshipStatus = 'none' | 'pending' | 'accepted';

interface FriendshipStatusResult {
  status: FriendshipStatus;
  direction: 'sent' | 'received' | null; // relative to current user
  friendshipId: string | null;
}

/**
 * Fetches the count of accepted friends for a given user
 * Uses RPC function to bypass RLS restrictions and optimize query
 */
export async function getFriendsCount(userId: string): Promise<number> {
  try {
    // Use RPC function to count friends (bypasses RLS restrictions)
    const { data, error } = await supabase
      .rpc('count_user_friends', { target_user_id: userId });

    if (error) {
      console.error('Error fetching friends count:', error);
      return 0;
    }

    return data || 0;
  } catch (error) {
    console.error('Error fetching friends count:', error);
    return 0;
  }
}

/**
 * Checks the friendship status between two users
 */
export async function checkFriendshipStatus(currentUserId: string, targetUserId: string): Promise<FriendshipStatusResult> {
  try {
    const { data, error } = await supabase
      .from('friendships')
      .select('*')
      .or(`and(user_id_1.eq.${currentUserId},user_id_2.eq.${targetUserId}),and(user_id_1.eq.${targetUserId},user_id_2.eq.${currentUserId})`)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return { status: 'none', direction: null, friendshipId: null };
    }

    const isSender = data.user_id_1 === currentUserId || data.requester_id === currentUserId;
    // Check legacy structure (user_id_1) vs new structure (requester_id) if exists

    let direction: 'sent' | 'received' | null = null;

    if (data.status === 'pending') {
      // For pending, we need to know who sent it
      // If requester_id exists, use it. Fallback to user_id_1 (legacy/convention)
      const requesterId = data.requester_id || data.user_id_1;
      direction = requesterId === currentUserId ? 'sent' : 'received';
    }

    return {
      status: data.status,
      direction,
      friendshipId: data.id
    };
  } catch (error) {
    console.error('Error checking friendship status:', error);
    return { status: 'none', direction: null, friendshipId: null };
  }
}

/**
 * Sends a friend request to a target user
 */
export async function sendFriendRequest(currentUserId: string, targetUserId: string): Promise<boolean> {
  try {
    // Ensure strictly ordered IDs to avoid duplicates if your constraint depends on it
    // OR rely on your schema constraints. 
    // Best practice usually: requester is distinct, but for unique constraint on (uid1, uid2), order matters?
    // Let's assume schema allows (user_id_1, user_id_2) to be inserted freely or has triggers.
    // We will just insert standard: user_1 (requester), user_2 (target)

    const { error } = await supabase
      .from('friendships')
      .insert({
        user_id_1: currentUserId, // Conventionally sender
        user_id_2: targetUserId,
        requester_id: currentUserId,
        status: 'pending'
      });

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error sending friend request:', error);
    return false;
  }
}

/**
 * Cancels a pending friend request or declines a received one
 * (Deletes the row)
 */
export async function cancelFriendRequest(friendshipId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('friendships')
      .delete()
      .eq('id', friendshipId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error cancelling friend request:', error);
    return false;
  }
}

/**
 * Accepts a received friend request
 */
export async function acceptFriendRequest(friendshipId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('id', friendshipId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error accepting friend request:', error);
    return false;
  }
}

/**
 * Removes a friend (unfriends)
 */
export async function removeFriend(friendshipId: string): Promise<boolean> {
  // Same as cancel/delete
  return cancelFriendRequest(friendshipId);
}
