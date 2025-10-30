import AsyncStorage from '@react-native-async-storage/async-storage';
import { PostWithProfile } from '../types/database';

const CACHE_KEY = 'feed_cache';

export interface FeedCache {
  posts: PostWithProfile[];
  lastUpdated: string; // ISO timestamp of the newest post
  cachedAt: string; // When the cache was created
}

/**
 * Get cached feed posts
 */
export async function getCachedFeed(): Promise<FeedCache | null> {
  try {
    const cached = await AsyncStorage.getItem(CACHE_KEY);
    if (!cached) return null;

    const feedCache: FeedCache = JSON.parse(cached);
    return feedCache;
  } catch (error) {
    console.error('Error reading feed cache:', error);
    return null;
  }
}

/**
 * Update the feed cache with all posts from the session
 * Cache persists until logout or timeout
 */
export async function updateFeedCache(newPosts: PostWithProfile[]): Promise<void> {
  try {
    if (!newPosts || newPosts.length === 0) return;

    // Sort posts by created_at descending (newest first)
    const sortedPosts = [...newPosts].sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    const feedCache: FeedCache = {
      posts: sortedPosts,
      lastUpdated: sortedPosts[0].created_at,
      cachedAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(feedCache));
  } catch (error) {
    console.error('Error updating feed cache:', error);
  }
}

/**
 * Merge posts, removing duplicates and sorting by date
 * Returns all unique posts sorted by created_at descending
 */
export function mergePosts(
  existingPosts: PostWithProfile[],
  newPosts: PostWithProfile[]
): PostWithProfile[] {
  // Create a map to avoid duplicates (using post ID as key)
  const postMap = new Map<string, PostWithProfile>();

  // Add all posts to the map
  [...existingPosts, ...newPosts].forEach(post => {
    postMap.set(post.id, post);
  });

  // Convert back to array and sort by created_at descending
  return Array.from(postMap.values()).sort((a, b) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

/**
 * Clear the feed cache
 */
export async function clearFeedCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CACHE_KEY);
  } catch (error) {
    console.error('Error clearing feed cache:', error);
  }
}

/**
 * Check if cache is still valid (less than 12 hours old)
 * Cache persists for the session and clears on logout or after 12 hours
 */
export function isCacheStale(cache: FeedCache): boolean {
  const cacheAge = Date.now() - new Date(cache.cachedAt).getTime();
  const TWELVE_HOURS = 12 * 60 * 60 * 1000;
  return cacheAge > TWELVE_HOURS;
}
