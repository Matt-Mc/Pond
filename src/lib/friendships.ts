import { supabase } from './supabase';

/**
 * Fetches the count of accepted friends for a given user
 * Optimized to use a single query instead of two separate queries
 *
 * @param userId - The user ID to fetch friends count for
 * @returns The total count of accepted friendships
 */
export async function getFriendsCount(userId: string): Promise<number> {
  try {
    const { data, error } = await supabase
      .from('friendships')
      .select('id', { count: 'exact', head: false })
      .eq('status', 'accepted')
      .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`);

    if (error) {
      console.error('Error fetching friends count:', error);
      return 0;
    }

    return data?.length || 0;
  } catch (error) {
    console.error('Error fetching friends count:', error);
    return 0;
  }
}
