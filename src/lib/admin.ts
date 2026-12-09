import { supabase } from './supabase';

const adminCache = new Map<string, { isAdmin: boolean; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000;

export async function isAdmin(userId?: string, email?: string): Promise<boolean> {
  const key = userId || email || '';
  if (!key) return false;
  const cached = adminCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) return cached.isAdmin;
  try {
    const q = supabase.from('admin_users').select('user_id');
    const { data, error } = await (userId ? q.eq('user_id', userId) : q.eq('email', email!.toLowerCase())).single();
    const res = !error && !!data;
    adminCache.set(key, { isAdmin: res, timestamp: Date.now() });
    return res;
  } catch (e) { console.error('Error checking admin status:', e); return false; }
}

export const clearAdminCache = () => adminCache.clear();

export interface DashboardMetrics {
  users: { total: number; newLast7Days: number; newLast30Days: number };
  posts: { total: number; today: number; thisWeek: number };
  reactions: { total: number; today: number; topEmojis: { emoji: string; count: number }[] };
  friendships: { total: number; pending: number; avgPerUser: number };
}

export async function fetchDashboardMetrics(): Promise<DashboardMetrics | null> {
  try {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const d7 = new Date(now.getTime() - 7 * 86_400_000).toISOString();
    const d30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
    const count = (t: string) => supabase.from(t).select('*', { count: 'exact', head: true });

    const [
      uAll, u7, u30, pAll, pDay, p7, rAll, rDay, rEmojis, fAcc, fPend,
    ] = await Promise.all([
      count('profiles'), count('profiles').gte('created_at', d7), count('profiles').gte('created_at', d30),
      count('posts'), count('posts').gte('created_at', today), count('posts').gte('created_at', d7),
      count('post_reactions'), count('post_reactions').gte('created_at', today),
      supabase.from('post_reactions').select('emoji'),
      count('friendships').eq('status', 'accepted'), count('friendships').eq('status', 'pending'),
    ]);

    const tally: Record<string, number> = {};
    for (const { emoji } of rEmojis.data || []) tally[emoji] = (tally[emoji] || 0) + 1;
    const topEmojis = Object.entries(tally).map(([emoji, count]) => ({ emoji, count })).sort((a, b) => b.count - a.count).slice(0, 5);
    const totalUsers = uAll.count || 0, totalFriends = fAcc.count || 0;

    return {
      users: { total: totalUsers, newLast7Days: u7.count || 0, newLast30Days: u30.count || 0 },
      posts: { total: pAll.count || 0, today: pDay.count || 0, thisWeek: p7.count || 0 },
      reactions: { total: rAll.count || 0, today: rDay.count || 0, topEmojis },
      friendships: {
        total: totalFriends,
        pending: fPend.count || 0,
        avgPerUser: totalUsers && totalFriends ? Math.round(((totalFriends * 2) / totalUsers) * 10) / 10 : 0,
      },
    };
  } catch (e) { console.error('Error fetching dashboard metrics:', e); return null; }
}
