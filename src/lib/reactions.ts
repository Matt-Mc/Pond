import type { Dispatch, SetStateAction } from 'react';
import { supabase } from './supabase';
import { ReactionGroup } from '../types/database';

type SummaryRow = { post_id: string; emoji: string; count: number | string; user_has_reacted: boolean; recent_user_names: string[] | null };
type ReactionMap = Record<string, ReactionGroup[]>;

export async function getPostReactions(postId: string, currentUserId: string): Promise<ReactionGroup[]> {
  const { data: rows, error } = await supabase.from('post_reactions').select('*').eq('post_id', postId).order('created_at', { ascending: false });
  if (error || !rows?.length) {
    if (error) console.error('Error fetching reactions:', error);
    return [];
  }
  const userIds = [...new Set(rows.map(r => r.user_id))];
  const { data: profiles } = await supabase.from('profiles').select('id, display_name').in('id', userIds);
  const names = new Map((profiles || []).map(p => [p.id, p.display_name || 'Anonymous']));
  const grouped: Record<string, ReactionGroup> = {};
  for (const r of rows) {
    const g = (grouped[r.emoji] ||= { emoji: r.emoji, count: 0, userHasReacted: false, users: [], recentUserNames: [] });
    g.count++;
    g.users.push(r.user_id);
    if (g.recentUserNames!.length < 5) g.recentUserNames!.push(names.get(r.user_id) || 'Anonymous');
    if (r.user_id === currentUserId) g.userHasReacted = true;
  }
  return Object.values(grouped);
}

export async function getPostReactionSummaries(postIds: string[]): Promise<ReactionMap> {
  if (!postIds.length) return {};
  const { data, error } = await supabase.rpc('get_post_reaction_summaries', { p_post_ids: postIds });
  if (error) {
    console.error('Error fetching batched reactions:', error);
    return {};
  }
  const map: ReactionMap = {};
  for (const row of (data || []) as SummaryRow[]) {
    (map[row.post_id] ||= []).push({
      emoji: row.emoji,
      count: Number(row.count),
      userHasReacted: row.user_has_reacted,
      users: [],
      recentUserNames: row.recent_user_names || [],
    });
  }
  return map;
}

export async function addReaction(postId: string, userId: string, emoji: string): Promise<boolean> {
  const { error } = await supabase.from('post_reactions').insert({ post_id: postId, user_id: userId, emoji });
  if (error) console.error('Error adding reaction:', error);
  return !error;
}

export async function removeReaction(postId: string, userId: string, emoji: string): Promise<boolean> {
  const { error } = await supabase.from('post_reactions').delete().eq('post_id', postId).eq('user_id', userId).eq('emoji', emoji);
  if (error) console.error('Error removing reaction:', error);
  return !error;
}

export function optimisticallyAddReaction(reactions: ReactionGroup[], emoji: string, userId: string, userName = 'You'): ReactionGroup[] {
  const idx = reactions.findIndex(r => r.emoji === emoji);
  if (idx < 0) return [...reactions, { emoji, count: 1, userHasReacted: true, users: [userId], recentUserNames: [userName] }];
  const g = reactions[idx];
  if (g.userHasReacted) return reactions;
  const recent = g.recentUserNames || [];
  const next = [...reactions];
  next[idx] = { ...g, count: g.count + 1, userHasReacted: true, users: [...g.users, userId], recentUserNames: recent.length < 5 ? [userName, ...recent] : recent };
  return next;
}

export function optimisticallyRemoveReaction(reactions: ReactionGroup[], emoji: string, userId: string): ReactionGroup[] {
  const idx = reactions.findIndex(r => r.emoji === emoji);
  if (idx < 0 || !reactions[idx].userHasReacted) return reactions;
  const g = reactions[idx];
  const next = [...reactions];
  if (g.count <= 1) next.splice(idx, 1);
  else next[idx] = { ...g, count: g.count - 1, userHasReacted: false, users: g.users.filter(id => id !== userId), recentUserNames: (g.recentUserNames || []).slice(1) };
  return next;
}

export function createReactionHandlers(
  user: { id: string; user_metadata?: { display_name?: string } } | null | undefined,
  setMap: Dispatch<SetStateAction<ReactionMap>>,
) {
  const apply = (mode: 'add' | 'remove') => async (postId: string, emoji: string) => {
    if (!user) return;
    const name = user.user_metadata?.display_name || 'You';
    setMap(prev => ({
      ...prev,
      [postId]: mode === 'add'
        ? optimisticallyAddReaction(prev[postId] || [], emoji, user.id, name)
        : optimisticallyRemoveReaction(prev[postId] || [], emoji, user.id),
    }));
    const ok = mode === 'add' ? await addReaction(postId, user.id, emoji) : await removeReaction(postId, user.id, emoji);
    if (!ok) {
      const fresh = await getPostReactions(postId, user.id);
      setMap(prev => ({ ...prev, [postId]: fresh }));
    }
  };
  return { onAdd: apply('add'), onRemove: apply('remove') };
}
