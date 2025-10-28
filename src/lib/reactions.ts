import { supabase } from './supabase';
import { Reaction, ReactionGroup } from '../types/database';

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
