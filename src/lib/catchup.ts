import { PostWithProfile } from '../types/database';

export function parseCheckpoint(raw: string | null): string | null {
  if (raw === null) return null;
  if (!Number.isFinite(Date.parse(raw))) throw new Error('Invalid reading checkpoint');
  return raw;
}

export function catchupPosts(posts: PostWithProfile[], through: string | null): PostWithProfile[] {
  if (!through) return posts;
  return posts.filter(post => Date.parse(post.created_at) > Date.parse(through));
}

export function reachedCheckpoint(posts: PostWithProfile[], through: string | null, hasMore: boolean): boolean {
  return !hasMore || Boolean(through && posts.some(post => Date.parse(post.created_at) <= Date.parse(through)));
}
