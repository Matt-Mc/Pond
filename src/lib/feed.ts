import { supabase } from './supabase';
import { PostWithProfile } from '../types/database';

interface FeedRow {
  id: string;
  user_id: string;
  content: string;
  image_url: string[] | null;
  created_at: string;
  updated_at: string;
  profile_id: string;
  profile_display_name: string | null;
  profile_avatar_url: string | null;
  profile_bio: string | null;
  profile_created_at: string;
  profile_updated_at: string;
}

export async function getFeedPage(
  offset: number,
  limit: number
): Promise<PostWithProfile[]> {
  const { data, error } = await supabase.rpc('get_feed_page', {
    p_offset: offset,
    p_limit: limit,
  });

  if (error) {
    throw error;
  }

  return ((data || []) as FeedRow[]).map((row) => ({
    id: row.id,
    user_id: row.user_id,
    content: row.content,
    image_url: row.image_url || undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
    profiles: {
      id: row.profile_id,
      display_name: row.profile_display_name || 'Anonymous',
      avatar_url: row.profile_avatar_url || undefined,
      bio: row.profile_bio || undefined,
      created_at: row.profile_created_at,
      updated_at: row.profile_updated_at,
    },
  }));
}
