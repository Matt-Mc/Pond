import { supabase } from './supabase';
import { Comment, PostCommentPreview } from '../types/database';

type BatchRow = {
  post_id: string; id: string; user_id: string; content: string; created_at: string;
  user_display_name: string; user_avatar_url?: string | null; comment_count: number | string;
};

export async function getComments(postId: string): Promise<Comment[]> {
  const comments: Comment[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data: rows, error } = await supabase.from('post_comments').select('*')
      .eq('post_id', postId).order('created_at', { ascending: true }).order('id').range(offset, offset + pageSize - 1);
    if (error) throw error;
    if (!rows?.length) break;
    const ids = [...new Set<string>(rows.map(r => r.user_id))];
    const { data: profiles, error: pe } = await supabase.from('profiles').select('id, display_name, avatar_url').in('id', ids);
    if (pe) throw pe;
    const byId = new Map((profiles || []).map(p => [p.id, p]));
    comments.push(...rows.map(r => ({
      ...r,
      user_display_name: byId.get(r.user_id)?.display_name || 'Pond member',
      user_avatar_url: byId.get(r.user_id)?.avatar_url,
    })));
    if (rows.length < pageSize) break;
  }
  return comments;
}

export async function addComment(postId: string, userId: string, userDisplayName: string, userAvatarUrl: string | undefined, content: string): Promise<Comment | null> {
  const { data, error } = await supabase.from('post_comments').insert({ post_id: postId, user_id: userId, content: content.trim() }).select().single();
  if (error) { console.error('Error adding comment:', error); return null; }
  return { ...data, user_display_name: userDisplayName, user_avatar_url: userAvatarUrl };
}

export async function deleteComment(postId: string, commentId: string): Promise<boolean> {
  const { error } = await supabase.from('post_comments').delete().eq('id', commentId).eq('post_id', postId).select('id').single();
  if (error) console.error('Error deleting comment:', error);
  return !error;
}

export async function getPostCommentsBatch(postIds: string[], limitPerPost = 3): Promise<Record<string, PostCommentPreview>> {
  if (!postIds.length) return {};
  const { data, error } = await supabase.rpc('get_post_comments_batch', { p_post_ids: postIds, p_limit_per_post: limitPerPost });
  if (error) { console.error('Error fetching batched comments:', error); return {}; }
  const grouped = Object.fromEntries(postIds.map(id => [id, { comments: [] as Comment[], totalCount: 0 }])) as Record<string, PostCommentPreview>;
  for (const row of (data || []) as BatchRow[]) {
    const p = (grouped[row.post_id] ||= { comments: [], totalCount: 0 });
    p.totalCount = Number(row.comment_count || p.totalCount);
    p.comments.push({
      id: row.id, post_id: row.post_id, user_id: row.user_id,
      user_display_name: row.user_display_name || 'Anonymous',
      user_avatar_url: row.user_avatar_url || undefined,
      content: row.content, created_at: row.created_at,
    });
  }
  return grouped;
}
