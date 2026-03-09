import { supabase } from './supabase';
import { Reaction, ReactionGroup } from '../types/database';

interface ReactionSummaryRow {
  post_id: string;
  emoji: string;
  count: number | string;
  user_has_reacted: boolean;
  recent_user_names: string[] | null;
}

export async function getPostReactions(
  postId: string,
  currentUserId: string
): Promise<ReactionGroup[]> {
  // Fetch reactions with user profiles
  const { data: reactionsData, error: reactionsError } = await supabase
    .from('post_reactions')
    .select('*')
    .eq('post_id', postId)
    .order('created_at', { ascending: false });

  if (reactionsError) {
    console.error('Error fetching reactions:', reactionsError);
    return [];
  }

  if (!reactionsData || reactionsData.length === 0) {
    return [];
  }

  // Get unique user IDs
  const userIds = [...new Set(reactionsData.map(r => r.user_id))];

  // Fetch user profiles
  const { data: profilesData, error: profilesError } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', userIds);

  if (profilesError) {
    console.error('Error fetching profiles:', profilesError);
  }

  // Create a map of user_id to display_name
  const userNamesMap = new Map(
    (profilesData || []).map(p => [p.id, p.display_name || 'Anonymous'])
  );

  // Group reactions by emoji
  const grouped = reactionsData.reduce((acc, reaction) => {
    if (!acc[reaction.emoji]) {
      acc[reaction.emoji] = {
        emoji: reaction.emoji,
        count: 0,
        userHasReacted: false,
        users: [],
        recentUserNames: [],
      };
    }
    acc[reaction.emoji].count++;
    acc[reaction.emoji].users.push(reaction.user_id);

    // Add display name to recent users (limit to 5)
    if (acc[reaction.emoji].recentUserNames!.length < 5) {
      const displayName = userNamesMap.get(reaction.user_id) || 'Anonymous';
      acc[reaction.emoji].recentUserNames!.push(displayName);
    }

    if (reaction.user_id === currentUserId) {
      acc[reaction.emoji].userHasReacted = true;
    }
    return acc;
  }, {} as Record<string, ReactionGroup>);

  return Object.values(grouped);
}

export async function getPostReactionSummaries(
  postIds: string[]
): Promise<Record<string, ReactionGroup[]>> {
  if (postIds.length === 0) {
    return {};
  }

  const { data, error } = await supabase.rpc('get_post_reaction_summaries', {
    p_post_ids: postIds,
  });

  if (error) {
    console.error('Error fetching batched reactions:', error);
    return {};
  }

  return (data || []).reduce((acc: Record<string, ReactionGroup[]>, row: ReactionSummaryRow) => {
    if (!acc[row.post_id]) {
      acc[row.post_id] = [];
    }

    acc[row.post_id].push({
      emoji: row.emoji,
      count: Number(row.count),
      userHasReacted: row.user_has_reacted,
      users: [],
      recentUserNames: row.recent_user_names || [],
    });

    return acc;
  }, {});
}

export async function addReaction(
  postId: string,
  userId: string,
  emoji: string
): Promise<boolean> {
  const { error } = await supabase.from('post_reactions').insert({
    post_id: postId,
    user_id: userId,
    emoji: emoji,
  });

  if (error) {
    console.error('Error adding reaction:', error);
    return false;
  }

  return true;
}

export async function removeReaction(
  postId: string,
  userId: string,
  emoji: string
): Promise<boolean> {
  const { error } = await supabase
    .from('post_reactions')
    .delete()
    .eq('post_id', postId)
    .eq('user_id', userId)
    .eq('emoji', emoji);

  if (error) {
    console.error('Error removing reaction:', error);
    return false;
  }

  return true;
}

/**
 * Optimistically adds a reaction to the local state without fetching from server
 * Reduces database calls by updating UI immediately
 *
 * @param reactions - Current reaction groups
 * @param emoji - Emoji to add
 * @param userId - User ID adding the reaction
 * @param userName - Display name of the user (for tooltip)
 * @returns Updated reaction groups
 */
export function optimisticallyAddReaction(
  reactions: ReactionGroup[],
  emoji: string,
  userId: string,
  userName: string = 'You'
): ReactionGroup[] {
  // Clone reactions array
  const updated = [...reactions];

  // Find existing reaction group for this emoji
  const existingIndex = updated.findIndex(r => r.emoji === emoji);

  if (existingIndex >= 0) {
    // Emoji already exists, update it
    const existing = { ...updated[existingIndex] };

    // Only add if user hasn't already reacted
    if (!existing.userHasReacted) {
      existing.count++;
      existing.userHasReacted = true;
      existing.users = [...existing.users, userId];

      // Add to recent user names (keep max 5)
      const recentNames = [...(existing.recentUserNames || [])];
      if (recentNames.length < 5) {
        recentNames.unshift(userName);
      }
      existing.recentUserNames = recentNames;

      updated[existingIndex] = existing;
    }
  } else {
    // New emoji, create new group
    updated.push({
      emoji,
      count: 1,
      userHasReacted: true,
      users: [userId],
      recentUserNames: [userName],
    });
  }

  return updated;
}

/**
 * Optimistically removes a reaction from the local state without fetching from server
 * Reduces database calls by updating UI immediately
 *
 * @param reactions - Current reaction groups
 * @param emoji - Emoji to remove
 * @param userId - User ID removing the reaction
 * @returns Updated reaction groups
 */
export function optimisticallyRemoveReaction(
  reactions: ReactionGroup[],
  emoji: string,
  userId: string
): ReactionGroup[] {
  // Clone reactions array
  const updated = [...reactions];

  // Find existing reaction group for this emoji
  const existingIndex = updated.findIndex(r => r.emoji === emoji);

  if (existingIndex >= 0) {
    const existing = { ...updated[existingIndex] };

    // Only remove if user has reacted
    if (existing.userHasReacted) {
      existing.count--;
      existing.userHasReacted = false;
      existing.users = existing.users.filter(id => id !== userId);

      // Remove from recent user names
      existing.recentUserNames = (existing.recentUserNames || []).slice(1);

      // If count is 0, remove the entire group
      if (existing.count === 0) {
        updated.splice(existingIndex, 1);
      } else {
        updated[existingIndex] = existing;
      }
    }
  }

  return updated;
}
