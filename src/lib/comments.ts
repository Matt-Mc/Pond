import { supabase } from './supabase';
import { Comment, PostCommentPreview } from '../types/database';

interface CommentBatchRow {
    post_id: string;
    id: string;
    user_id: string;
    content: string;
    created_at: string;
    user_display_name: string;
    user_avatar_url?: string | null;
    comment_count: number | string;
}

/**
 * Get comments for a specific post with user profile info
 */
export async function getComments(postId: string): Promise<Comment[]> {
    // Fetch comments for this post
    const { data: commentsData, error: commentsError } = await supabase
        .from('post_comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

    if (commentsError) {
        console.error('Error fetching comments:', commentsError);
        return [];
    }

    if (!commentsData || commentsData.length === 0) {   
        return [];
    }

    // Get unique user IDs
    const userIds = [...new Set(commentsData.map(c => c.user_id))];

    // Fetch user profiles
    const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .in('id', userIds);

    if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
    }

    // Create a map of user_id to profile
    const profilesMap = new Map(
        (profilesData || []).map(p => [p.id, p])
    );

    // Map comments with profile info
    return commentsData.map(comment => ({
        id: comment.id,
        post_id: comment.post_id,
        user_id: comment.user_id,
        user_display_name: profilesMap.get(comment.user_id)?.display_name || 'Anonymous',
        user_avatar_url: profilesMap.get(comment.user_id)?.avatar_url,
        content: comment.content,
        created_at: comment.created_at,
    }));
}

/**
 * Add a new comment to a post
 */
export async function addComment(
    postId: string,
    userId: string,
    userDisplayName: string,
    userAvatarUrl: string | undefined,
    content: string
): Promise<Comment | null> {
    const { data, error } = await supabase
        .from('post_comments')
        .insert({
            post_id: postId,
            user_id: userId,
            content: content.trim(),
        })
        .select()
        .single();

    if (error) {
        console.error('Error adding comment:', error);
        return null;
    }

    // Return the comment with user info attached
    return {
        id: data.id,
        post_id: data.post_id,
        user_id: data.user_id,
        user_display_name: userDisplayName,
        user_avatar_url: userAvatarUrl,
        content: data.content,
        created_at: data.created_at,
    };
}

/**
 * Delete a comment
 */
export async function deleteComment(postId: string, commentId: string): Promise<boolean> {
    const { error } = await supabase
        .from('post_comments')
        .delete()
        .eq('id', commentId);

    if (error) {
        console.error('Error deleting comment:', error);
        return false;
    }

    return true;
}

/**
 * Get comment count for a post
 */
export async function getCommentCount(postId: string): Promise<number> {
    const { count, error } = await supabase
        .from('post_comments')
        .select('*', { count: 'exact', head: true })
        .eq('post_id', postId);

    if (error) {
        console.error('Error getting comment count:', error);
        return 0;
    }

    return count || 0;
}

export async function getPostCommentsBatch(
    postIds: string[],
    limitPerPost: number = 3
): Promise<Record<string, PostCommentPreview>> {
    if (postIds.length === 0) {
        return {};
    }

    const { data, error } = await supabase.rpc('get_post_comments_batch', {
        p_post_ids: postIds,
        p_limit_per_post: limitPerPost,
    });

    if (error) {
        console.error('Error fetching batched comments:', error);
        return {};
    }

    const grouped = postIds.reduce<Record<string, PostCommentPreview>>((acc, postId) => {
        acc[postId] = { comments: [], totalCount: 0 };
        return acc;
    }, {});

    (data || []).forEach((row: CommentBatchRow) => {
        const preview = grouped[row.post_id] || { comments: [], totalCount: 0 };
        preview.totalCount = Number(row.comment_count || preview.totalCount);
        preview.comments.push({
            id: row.id,
            post_id: row.post_id,
            user_id: row.user_id,
            user_display_name: row.user_display_name || 'Anonymous',
            user_avatar_url: row.user_avatar_url || undefined,
            content: row.content,
            created_at: row.created_at,
        });
        grouped[row.post_id] = preview;
    });

    return grouped;
}
