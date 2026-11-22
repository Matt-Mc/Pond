import React from 'react';
import { Text } from 'react-native';
import { Post } from '../types/database';

interface ProfilePostsProps {
  posts: Post[];
  renderPost: (post: Post) => React.ReactNode;
  activity?: React.ReactNode;
  emptyState: React.ReactNode;
}

export default function ProfilePosts({ posts, renderPost, activity, emptyState }: ProfilePostsProps) {
  const pinned = posts.filter(post => post.is_pinned);
  const recent = posts.filter(post => !post.is_pinned);
  const heading = 'text-xl font-heading font-bold text-pond-text mb-4';

  return <>
    {pinned.length > 0 && <>
      <Text accessibilityRole="header" className={heading}>Pinned posts</Text>
      {pinned.map(renderPost)}
    </>}
    {activity}
    {recent.length > 0 && pinned.length > 0 &&
      <Text accessibilityRole="header" className={heading}>Other posts</Text>}
    {activity !== undefined && pinned.length === 0 && <Text accessibilityRole="header" className={heading}>Posts</Text>}
    {recent.map(renderPost)}
    {!posts.length && emptyState}
  </>;
}
