import { supabase } from './supabase';
import { PostingHistory, ContributionDay } from '../types/database';

/**
 * Fetch posting history for a user
 * @param userId The user ID to fetch history for
 * @param daysBack How many days of history to fetch (default: 365)
 * @returns Array of PostingHistory records
 */
export async function fetchPostingHistory(
  userId: string,
  daysBack: number = 365
): Promise<PostingHistory[]> {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);
    const startDateStr = startDate.toISOString().split('T')[0];

    const { data, error } = await supabase
      .from('posting_history')
      .select('*')
      .eq('user_id', userId)
      .gte('post_date', startDateStr)
      .order('post_date', { ascending: true });

    if (error) {
      console.error('Error fetching posting history:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Failed to fetch posting history:', error);
    return [];
  }
}

/**
 * Process posting history data into contribution days with binary levels
 * @param history Array of PostingHistory records
 * @returns Array of ContributionDay with binary levels (0 or 1)
 */
export function processPostingHistory(history: PostingHistory[]): ContributionDay[] {
  if (history.length === 0) return [];
  
  // Map to ContributionDay with binary levels
  return history.map(record => {
    const level: 0 | 1 = record.post_count > 0 ? 1 : 0; // Binary: posted or not
    return {
      date: record.post_date,
      count: record.post_count,
      level,
    };
  });
}

/**
 * Fetch and process posting history in one call
 * Convenience function for components
 */
export async function getContributionData(
  userId: string,
  daysBack: number = 365
): Promise<ContributionDay[]> {
  const history = await fetchPostingHistory(userId, daysBack);
  return processPostingHistory(history);
}
