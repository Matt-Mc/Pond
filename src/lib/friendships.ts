import { supabase } from './supabase';

/**
 * Fetches the count of accepted friends for a given user
 * Uses RPC function to bypass RLS restrictions and optimize query
 *
 * @param userId - The user ID to fetch friends count for
 * @returns The total count of accepted friendships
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
