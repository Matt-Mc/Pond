import { supabase } from './supabase';
import { PostWithProfile } from '../types/database';
import { parseCheckpoint, type CatchupCursor, type CatchupPageRequest } from './catchup';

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

  const rows = (data || []) as FeedRow[];
  if (!rows.length) return [];
  const ids = rows.map(row => row.id);
  const eventFields = 'id,event_title,event_starts_at,event_ends_at,event_location,event_timezone,event_cancelled';
  const details = await supabase.from('posts').select(`${eventFields},recipient_ids`).in('id', ids);
  const missingAudience = details.error && ['42703', 'PGRST204'].includes(details.error.code)
    && details.error.message.includes('recipient_ids');
  const { data: events, error: eventError } = missingAudience
    ? await supabase.from('posts').select(eventFields).in('id', ids) : details;
  // Older deployments can serve ordinary posts before event columns are installed.
  // Keep other failures visible rather than silently stripping event details.
  const missingEventColumns = eventError && ['42703', 'PGRST204'].includes(eventError.code)
    && /event_(title|starts_at|ends_at|location|timezone|cancelled)/.test(eventError.message);
  if (eventError && !missingEventColumns) throw eventError;
  const eventById = new Map((events || []).map(event => [event.id, event]));
  return rows.map(row => ({ ...eventById.get(row.id), ...feedPost(row) }));
}

function feedPost(row: FeedRow): PostWithProfile {
  return {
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
  };
}

type PreviewFeedRow = FeedRow & Pick<PostWithProfile,
  'recipient_ids' | 'event_title' | 'event_starts_at' | 'event_ends_at' |
  'event_location' | 'event_timezone' | 'event_cancelled'
>;

export async function getCatchupPreviewPage(
  accountId: string,
  request: CatchupPageRequest,
): Promise<{ through: string | null; posts: PostWithProfile[]; next: CatchupCursor | null }> {
  const { data, error } = await supabase.rpc('get_catchup_preview_page', {
    p_account_id: accountId,
    p_after: request.after,
    p_through: request.kind === 'start' ? null : request.through,
    p_cursor_at: request.kind === 'start' ? null : request.cursor.at,
    p_cursor_id: request.kind === 'start' ? null : request.cursor.id,
    p_include_cursor: request.kind === 'resume',
  });
  if (error) throw error;
  if (!data || !Array.isArray(data.rows) || typeof data.has_more !== 'boolean' ||
      (data.through !== null && typeof data.through !== 'string') ||
      (data.through === null && data.rows.length) || data.rows.length > 10 ||
      (data.has_more && data.rows.length !== 10)) {
    throw new Error('Invalid catch-up page');
  }
  const through = parseCheckpoint(data.through);
  const rows = data.rows as PreviewFeedRow[];
  const posts = rows.map(row => ({
    ...feedPost(row),
    recipient_ids: row.recipient_ids,
    event_title: row.event_title,
    event_starts_at: row.event_starts_at,
    event_ends_at: row.event_ends_at,
    event_location: row.event_location,
    event_timezone: row.event_timezone,
    event_cancelled: row.event_cancelled,
  }));
  const last = posts[posts.length - 1];
  return { through, posts, next: data.has_more ? { at: last.created_at, id: last.id } : null };
}
