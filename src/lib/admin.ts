import { supabase } from './supabase';

/**
 * Cache for admin status to reduce database queries
 */
const adminCache = new Map<string, { isAdmin: boolean; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Check if a user is an admin by querying the admin_users table
 * @param userId - User's ID
 * @param email - User's email address (fallback)
 * @returns Promise<boolean> - true if user is an admin
 */
export async function isAdmin(userId?: string, email?: string): Promise<boolean> {
  if (!userId && !email) return false;

  // Check cache first
  const cacheKey = userId || email || '';
  const cached = adminCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.isAdmin;
  }

  try {
    // Query admin_users table
    const query = supabase.from('admin_users').select('user_id');

    if (userId) {
      query.eq('user_id', userId);
    } else if (email) {
      query.eq('email', email.toLowerCase());
    }

    const { data, error } = await query.single();

    const result = !error && !!data;

    // Update cache
    adminCache.set(cacheKey, { isAdmin: result, timestamp: Date.now() });

    return result;
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
}

/**
 * Clear the admin cache (useful after granting/revoking admin access)
 */
export function clearAdminCache() {
  adminCache.clear();
}

/**
 * Dashboard metrics interface
 */
export interface DashboardMetrics {
  users: {
    total: number;
    newLast7Days: number;
    newLast30Days: number;
  };
  posts: {
    total: number;
    today: number;
    thisWeek: number;
  };
  reactions: {
    total: number;
    today: number;
    topEmojis: { emoji: string; count: number }[];
  };
  friendships: {
    total: number;
    pending: number;
    avgPerUser: number;
  };
}

/**
 * Fetch all dashboard metrics
 * Requires admin privileges
 */
export async function fetchDashboardMetrics(): Promise<DashboardMetrics | null> {
  try {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

    // Fetch user metrics
    const { count: totalUsers } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true });

    const { count: newUsers7Days } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', sevenDaysAgo);

    const { count: newUsers30Days } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', thirtyDaysAgo);

    // Fetch post metrics
    const { count: totalPosts } = await supabase
      .from('posts')
      .select('*', { count: 'exact', head: true });

    const { count: postsToday } = await supabase
      .from('posts')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', today);

    const { count: postsThisWeek } = await supabase
      .from('posts')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', sevenDaysAgo);

    // Fetch reaction metrics
    const { count: totalReactions } = await supabase
      .from('post_reactions')
      .select('*', { count: 'exact', head: true });

    const { count: reactionsToday } = await supabase
      .from('post_reactions')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', today);

    // Fetch top emojis
    const { data: reactionsData } = await supabase
      .from('post_reactions')
      .select('emoji');

    const emojiCounts = (reactionsData || []).reduce((acc, { emoji }) => {
      acc[emoji] = (acc[emoji] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const topEmojis = Object.entries(emojiCounts)
      .map(([emoji, count]) => ({ emoji, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Fetch friendship metrics
    const { count: totalFriendships } = await supabase
      .from('friendships')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'accepted');

    const { count: pendingFriendships } = await supabase
      .from('friendships')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');

    const avgPerUser = totalUsers && totalFriendships
      ? (totalFriendships * 2) / totalUsers // Each friendship counts for 2 users
      : 0;

    return {
      users: {
        total: totalUsers || 0,
        newLast7Days: newUsers7Days || 0,
        newLast30Days: newUsers30Days || 0,
      },
      posts: {
        total: totalPosts || 0,
        today: postsToday || 0,
        thisWeek: postsThisWeek || 0,
      },
      reactions: {
        total: totalReactions || 0,
        today: reactionsToday || 0,
        topEmojis,
      },
      friendships: {
        total: totalFriendships || 0,
        pending: pendingFriendships || 0,
        avgPerUser: Math.round(avgPerUser * 10) / 10,
      },
    };
  } catch (error) {
    console.error('Error fetching dashboard metrics:', error);
    return null;
  }
}
