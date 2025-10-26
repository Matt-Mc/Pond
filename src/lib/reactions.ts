import { supabase } from './supabase';
import { Reaction, ReactionGroup } from '../types/database';

export async function getPostReactions(
  postId: string,
  currentUserId: string
): Promise<ReactionGroup[]> {
  const { data, error } = await supabase
    .from('post_reactions')
    .select('*')
    .eq('post_id', postId);

  if (error) {
    console.error('Error fetching reactions:', error);
    return [];
  }

  // Group reactions by emoji
  const grouped = data.reduce((acc, reaction) => {
    if (!acc[reaction.emoji]) {
      acc[reaction.emoji] = {
        emoji: reaction.emoji,
        count: 0,
        userHasReacted: false,
        users: [],
      };
    }
    acc[reaction.emoji].count++;
    acc[reaction.emoji].users.push(reaction.user_id);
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
