import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Platform, Pressable } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import Avatar from './Avatar';
import { useMiniProfile } from './MiniProfile';
import { Comment, PostCommentPreview } from '../types/database';
import { getComments, addComment, deleteComment } from '../lib/comments';
import { useAuth } from '../lib/AuthContext';
import { Button, ButtonText, Input, InputField } from './ui';

const VISIBLE = 3;

function formatAge(iso: string) {
  const d = new Date(iso), mins = Math.floor((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return days < 7 ? `${days}d` : d.toLocaleDateString();
}

export default function CommentSection({ postId, postOwnerId, initialPreview }: { postId: string; postOwnerId: string; initialPreview?: PostCommentPreview }) {
  const openProfile = useMiniProfile();
  const { palette } = usePondTheme();
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<Comment[]>(initialPreview?.comments || []);
  const [totalCount, setTotalCount] = useState(initialPreview?.totalCount || 0);
  const [newComment, setNewComment] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingFull, setIsLoadingFull] = useState(false);
  const [error, setError] = useState('');
  const [loadedFull, setLoadedFull] = useState((initialPreview?.comments?.length || 0) >= (initialPreview?.totalCount || 0));
  const submitting = useRef(false);
  const loadingFull = useRef(false);

  useEffect(() => {
    setComments(initialPreview?.comments || []);
    setTotalCount(initialPreview?.totalCount || 0);
    setShowAll(false);
    setLoadedFull((initialPreview?.comments?.length || 0) >= (initialPreview?.totalCount || 0));
  }, [initialPreview, postId]);

  const handleSubmit = async () => {
    if (!user || !newComment.trim() || submitting.current || loadingFull.current) return;
    submitting.current = true; setError(''); setIsSubmitting(true);
    try {
      const name = profile?.display_name || user.user_metadata?.display_name || 'Anonymous';
      const comment = await addComment(postId, user.id, name, profile?.avatar_url || undefined, newComment);
      if (comment) {
        setComments(prev => [...prev, comment]);
        setTotalCount(n => n + 1);
        setNewComment('');
        if (loadedFull && comments.length >= VISIBLE) setShowAll(true);
      } else setError('Your comment could not be posted. Your text is still here; please try again.');
    } catch (e) {
      console.error('Error adding comment:', e);
      setError('Your comment could not be posted. Your text is still here; please try again.');
    } finally { submitting.current = false; setIsSubmitting(false); }
  };

  const handleDelete = async (commentId: string) => {
    if (loadingFull.current) return;
    setError('');
    if (await deleteComment(postId, commentId)) {
      setComments(prev => prev.filter(c => c.id !== commentId));
      setTotalCount(n => Math.max(n - 1, 0));
    } else setError('The comment could not be deleted. Please try again.');
  };

  const handleShowAll = async () => {
    if (loadingFull.current || submitting.current) return;
    loadingFull.current = true; setError('');
    try {
      if (!loadedFull) {
        setIsLoadingFull(true);
        const all = (await getComments(postId)).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        setComments(all); setTotalCount(all.length); setLoadedFull(true);
      }
      setShowAll(true);
    } catch { setError('Comments couldn’t be loaded. Select View all to retry.'); }
    finally { loadingFull.current = false; setIsLoadingFull(false); }
  };

  const visible = showAll ? comments : comments.slice(-VISIBLE);
  const hiddenCount = Math.max(totalCount - VISIBLE, 0);

  return (
    <View className="mt-2 pt-3 border-t border-pond-border-light">
      {!!error && <Text accessibilityRole="alert" className="text-pond-text mb-3">{error}</Text>}
      {totalCount > 0 && (
        <View className="mb-3">
          {!showAll && (hiddenCount > 0 || totalCount > comments.length) && (
            <Pressable onPress={() => void handleShowAll()} disabled={isLoadingFull || isSubmitting} className="mb-3 self-start rounded-full border border-pond-accent-subtle bg-pond-accent-light px-3 py-1.5">
              <Text className="text-pond-accent text-xs font-semibold">View all {totalCount} comments</Text>
            </Pressable>
          )}
          {isLoadingFull && <Text className="mb-3 text-xs font-medium text-pond-subtext">Loading comments...</Text>}
          {visible.map(c => {
            const own = user?.id === c.user_id;
            const canDel = !!user && (own || user.id === postOwnerId);
            return (
              <View key={c.id} className="mb-3 flex-row items-start">
                <Pressable
                  accessibilityRole="button" accessibilityHint={`Open ${c.user_display_name}’s mini profile`}
                  onPress={e => openProfile(c.user_id, { display_name: c.user_display_name, avatar_url: c.user_avatar_url }, e)}
                  style={({ hovered }: any) => [{ flex: 1, borderRadius: 16 }, hovered && Platform.OS === 'web' && { opacity: 0.96, transform: [{ translateY: -1 }] }]}
                >
                  <View className={`flex-row rounded-2xl border px-3 py-3 shadow-soft-xs ${own ? 'border-pond-accent-subtle bg-pond-accent-light/80' : 'border-pond-border bg-pond-surface'}`}>
                    <Avatar avatarUrl={c.user_avatar_url} displayName={c.user_display_name} size="sm" className="mr-3 mt-0.5" />
                    <View className="flex-1">
                      <View className="mb-2 flex-row items-start justify-between gap-2">
                        <View className="flex-1 flex-row items-center flex-wrap">
                          <Text className="mr-2 text-sm font-semibold text-pond-text" style={Platform.OS === 'web' ? { cursor: 'pointer' } as any : undefined}>{c.user_display_name}</Text>
                          {own && <View className="mr-2 rounded-full border border-pond-accent-subtle bg-pond-surface px-2 py-0.5"><Text className="text-2xs font-semibold uppercase tracking-wide text-pond-accent">You</Text></View>}
                        </View>
                        <View className="rounded-full border border-pond-sand-light bg-pond-page px-2 py-1">
                          <Text className="text-2xs font-medium text-pond-subtext">{formatAge(c.created_at)}</Text>
                        </View>
                      </View>
                      <View className="rounded-xl border border-pond-sand-light bg-pond-page/90 px-3 py-2.5">
                        <Text className="text-sm leading-6 text-pond-text">{c.content}</Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
                {canDel && (
                  <Pressable onPress={() => void handleDelete(c.id)} className="ml-2 mt-2 h-7 w-7 items-center justify-center rounded-full border border-pond-warm-subtle bg-pond-warm-light">
                    <Text className="text-xs font-bold text-pond-warm">×</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          {showAll && hiddenCount > 0 && (
            <Pressable onPress={() => setShowAll(false)} className="mt-1 self-start rounded-full border border-pond-sand bg-pond-page px-3 py-1.5">
              <Text className="text-pond-subtext text-xs font-semibold">Show less</Text>
            </Pressable>
          )}
        </View>
      )}
      {user && (
        <View className="flex-row items-center">
          <Avatar avatarUrl={profile?.avatar_url} displayName={profile?.display_name || user.user_metadata?.display_name || 'You'} size="xs" className="mr-2" />
          <View className="flex-1 flex-row items-center">
            <Input variant="rounded" size="sm" className="flex-1 min-h-[44px] border-pond-border-light bg-pond-page-soft px-3">
              <InputField value={newComment} onChangeText={setNewComment} placeholder="Add a comment..." placeholderTextColor={palette.subtext} className="text-pond-text text-sm" multiline={false} onSubmitEditing={handleSubmit} returnKeyType="send" />
            </Input>
            {newComment.trim().length > 0 && (
              <Button onPress={handleSubmit} disabled={isSubmitting} size="sm" className="ml-2 rounded-full px-4">
                <ButtonText className={`text-sm font-semibold text-white ${isSubmitting ? 'opacity-50' : ''}`}>Post</ButtonText>
              </Button>
            )}
          </View>
        </View>
      )}
    </View>
  );
}
