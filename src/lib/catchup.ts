import { PostWithProfile } from '../types/database';

export function parseCheckpoint(raw: string | null): string | null {
  if (raw === null) return null;
  if (!Number.isFinite(Date.parse(raw))) throw new Error('Invalid reading checkpoint');
  return raw;
}

// Postgres retains microseconds. Two posts in the same millisecond can straddle a mark.
export function comparePostTimes(a: string, b: string): number {
  const milliseconds = Date.parse(a) - Date.parse(b);
  if (milliseconds) return milliseconds;
  const fraction = (value: string) => (value.match(/\.(\d+)/)?.[1] || '').padEnd(6, '0').slice(3, 6);
  return Number(fraction(a)) - Number(fraction(b));
}

export function catchupPosts(posts: PostWithProfile[], through: string | null): PostWithProfile[] {
  if (!through) return posts;
  return posts.filter(post => comparePostTimes(post.created_at, through) > 0);
}

export function reachedCheckpoint(posts: PostWithProfile[], through: string | null, hasMore: boolean): boolean {
  return !hasMore || Boolean(through && posts.some(post => comparePostTimes(post.created_at, through) <= 0));
}
