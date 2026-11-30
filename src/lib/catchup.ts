import { PostWithProfile } from '../types/database';

export type CatchupCursor = { at: string; id: string };
export type CatchupPageRequest =
  | { kind: 'start'; after: string | null }
  | { kind: 'review'; after: string | null; through: string }
  | { kind: 'resume' | 'next'; after: string | null; through: string; cursor: CatchupCursor };
export type CatchupResume = { after: string | null; through: string; anchor: CatchupCursor; offeredIds: string[] };

const validTime = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));

const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export function parseCatchupResume(raw: string | null): CatchupResume | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || !('after' in value) ||
        !('through' in value) || !('anchor' in value)) return null;
    const { after, through, anchor } = value;
    if (!validTime(through) || (after !== null && !validTime(after)) ||
        !anchor || typeof anchor !== 'object' || !('at' in anchor) ||
        !('id' in anchor) || !validTime(anchor.at) || !validId(anchor.id)) return null;
    if (comparePostTimes(anchor.at, through) > 0 || (after && comparePostTimes(anchor.at, after) <= 0)) return null;
    const offeredIds = 'offeredIds' in value && Array.isArray(value.offeredIds) && value.offeredIds.every(validId)
      ? value.offeredIds : [];
    return { after, through, anchor: { at: anchor.at, id: anchor.id }, offeredIds };
  } catch {
    return null;
  }
}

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
