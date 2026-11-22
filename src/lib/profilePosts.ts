import { supabase } from './supabase';
import { Post } from '../types/database';

export async function getProfilePosts(userId: string): Promise<Post[]> {
  // Pins can accumulate beyond a single PostgREST result page. Use a stable
  // cursor so posting a new moment during loading doesn't shift later pages.
  const posts: Post[] = [];
  const pageSize = 250;
  for (;;) {
    let query = supabase.from('posts').select('*').eq('user_id', userId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(pageSize);
    const last = posts[posts.length - 1];
    if (last) query = query.or(`created_at.lt.${last.created_at},and(created_at.eq.${last.created_at},id.lt.${last.id})`);
    const { data, error } = await query;
    if (error) throw error;
    posts.push(...data);
    if (data.length < pageSize) return posts;
  }
}
