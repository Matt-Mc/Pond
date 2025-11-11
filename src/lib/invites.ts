import { supabase } from './supabase';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface InviteCode {
  id: string;
  user_id: string;
  code: string;
  created_at: string;
  uses_count: number;
  max_uses: number | null;
  expires_at: string | null;
  is_active: boolean;
}

export interface UserReferral {
  id: string;
  inviter_id: string;
  invitee_id: string;
  invite_code_id: string;
  invited_at: string;
  signup_completed_at: string | null;
}

export interface UserReferralWithProfile extends UserReferral {
  invitee_profile?: {
    display_name: string;
    avatar_url: string | null;
  };
}

export interface InviteStats {
  total_invites_sent: number;
  successful_signups: number;
  pending_invites: number;
  invite_rank: number;
}

export interface TopInviter {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  successful_signups: number;
}

// ============================================================================
// CORE INVITE CODE FUNCTIONS
// ============================================================================

/**
 * Get or create a user's permanent invite code
 * Each user gets one permanent invite code that's auto-generated on first access
 */
export async function getOrCreateInviteCode(userId: string): Promise<InviteCode | null> {
  try {
    // First, try to get existing active invite code
    const { data: existingCode, error: fetchError } = await supabase
      .from('invite_codes')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchError) {
      console.error('Error fetching invite code:', fetchError);
      throw fetchError;
    }

    if (existingCode) {
      return existingCode;
    }

    // Generate new invite code using database function
    const { data: codeData, error: codeError } = await supabase
      .rpc('generate_invite_code', { target_user_id: userId });

    if (codeError) {
      console.error('Error generating invite code:', codeError);
      throw codeError;
    }

    // Create the invite code record
    const { data: newCode, error: insertError } = await supabase
      .from('invite_codes')
      .insert({
        user_id: userId,
        code: codeData,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error inserting invite code:', insertError);
      throw insertError;
    }

    return newCode;
  } catch (error) {
    console.error('Error in getOrCreateInviteCode:', error);
    return null;
  }
}

/**
 * Validate an invite code
 * Checks if code exists, is active, not expired, and hasn't reached max uses
 */
export async function validateInviteCode(code: string): Promise<{
  valid: boolean;
  inviteCode?: InviteCode;
  error?: string;
}> {
  try {
    if (!code || code.trim().length === 0) {
      return { valid: false, error: 'Please enter an invite code' };
    }

    const { data, error } = await supabase
      .from('invite_codes')
      .select('*')
      .eq('code', code.toUpperCase().trim())
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      console.error('Error validating invite code:', error);
      throw error;
    }

    if (!data) {
      return { valid: false, error: 'Invalid invite code' };
    }

    // Check if code has expired
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      return { valid: false, error: 'This invite code has expired' };
    }

    // Check if code has reached max uses
    if (data.max_uses !== null && data.uses_count >= data.max_uses) {
      return { valid: false, error: 'This invite code has reached its maximum uses' };
    }

    return { valid: true, inviteCode: data };
  } catch (error) {
    console.error('Error in validateInviteCode:', error);
    return { valid: false, error: 'Failed to validate invite code' };
  }
}

/**
 * Record a successful referral after a user signs up with an invite code
 * Uses SECURITY DEFINER function to bypass RLS (works for unconfirmed users)
 */
export async function recordReferral(
  inviteCodeId: string,
  inviterId: string,
  inviteeId: string
): Promise<boolean> {
  try {
    // Call the secure database function that bypasses RLS
    const { data, error } = await supabase
      .rpc('record_invite_referral', {
        p_invite_code_id: inviteCodeId,
        p_inviter_id: inviterId,
        p_invitee_id: inviteeId,
      });

    if (error) {
      console.error('Error recording referral:', error);
      return false;
    }

    // The function returns true if successful, false otherwise
    return data === true;
  } catch (error) {
    console.error('Error in recordReferral:', error);
    return false;
  }
}

// ============================================================================
// REFERRAL DATA FUNCTIONS
// ============================================================================

/**
 * Get list of people a user has invited
 * Returns referrals with profile information
 */
export async function getUserReferrals(userId: string): Promise<UserReferralWithProfile[]> {
  try {
    const { data, error } = await supabase
      .from('user_referrals')
      .select(`
        *,
        profiles!user_referrals_invitee_id_fkey (
          display_name,
          avatar_url
        )
      `)
      .eq('inviter_id', userId)
      .order('invited_at', { ascending: false });

    if (error) {
      console.error('Error fetching user referrals:', error);
      throw error;
    }

    // Transform the data to include profile info
    return (data || []).map((referral: any) => ({
      id: referral.id,
      inviter_id: referral.inviter_id,
      invitee_id: referral.invitee_id,
      invite_code_id: referral.invite_code_id,
      invited_at: referral.invited_at,
      signup_completed_at: referral.signup_completed_at,
      invitee_profile: referral.profiles || undefined,
    }));
  } catch (error) {
    console.error('Error in getUserReferrals:', error);
    return [];
  }
}

/**
 * Get invite statistics for a user
 * Returns total invites, successful signups, pending invites, and rank
 */
export async function getUserInviteStats(userId: string): Promise<InviteStats> {
  try {
    const { data, error } = await supabase
      .rpc('get_invite_stats', { target_user_id: userId });

    if (error) {
      console.error('Error fetching invite stats:', error);
      throw error;
    }

    // The function returns an array, get the first result
    const stats = data?.[0];

    return {
      total_invites_sent: stats?.total_invites_sent || 0,
      successful_signups: stats?.successful_signups || 0,
      pending_invites: stats?.pending_invites || 0,
      invite_rank: stats?.invite_rank || 0,
    };
  } catch (error) {
    console.error('Error in getUserInviteStats:', error);
    return {
      total_invites_sent: 0,
      successful_signups: 0,
      pending_invites: 0,
      invite_rank: 0,
    };
  }
}

// ============================================================================
// LEADERBOARD FUNCTIONS
// ============================================================================

/**
 * Get top inviters for the leaderboard
 * Returns users with the most successful invites
 */
export async function getTopInviters(limit: number = 10): Promise<TopInviter[]> {
  try {
    // Get all referrals with completed signups
    const { data, error } = await supabase
      .from('user_referrals')
      .select(`
        inviter_id,
        profiles!user_referrals_inviter_id_fkey (
          display_name,
          avatar_url
        )
      `)
      .not('signup_completed_at', 'is', null);

    if (error) {
      console.error('Error fetching top inviters:', error);
      throw error;
    }

    // Group by inviter and count
    const inviterMap = new Map<string, TopInviter>();

    (data || []).forEach((referral: any) => {
      const inviterId = referral.inviter_id;
      if (!inviterMap.has(inviterId)) {
        inviterMap.set(inviterId, {
          user_id: inviterId,
          display_name: referral.profiles?.display_name || 'Unknown User',
          avatar_url: referral.profiles?.avatar_url || null,
          successful_signups: 0,
        });
      }
      const inviter = inviterMap.get(inviterId);
      if (inviter) {
        inviter.successful_signups++;
      }
    });

    // Convert to array, sort by successful signups, and limit
    return Array.from(inviterMap.values())
      .sort((a, b) => b.successful_signups - a.successful_signups)
      .slice(0, limit);
  } catch (error) {
    console.error('Error in getTopInviters:', error);
    return [];
  }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate the full invite URL for sharing
 * Format: https://pondsocial.ca/invite/CODE
 */
export function generateInviteUrl(code: string): string {
  // Use window.location.origin if available (web), otherwise use production URL
  const baseUrl = typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'https://pondsocial.ca';

  return `${baseUrl}/invite/${code}`;
}

/**
 * Format invite code for display (adds hyphens for readability)
 * Example: "ABCD1234" -> "ABCD-1234"
 */
export function formatInviteCode(code: string): string {
  if (code.length === 8) {
    return `${code.slice(0, 4)}-${code.slice(4)}`;
  }
  return code;
}

/**
 * Check if a user was invited by someone
 * Returns the inviter's user ID if they were invited, null otherwise
 */
export async function getInvitedBy(userId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('user_referrals')
      .select('inviter_id')
      .eq('invitee_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error checking who invited user:', error);
      return null;
    }

    return data?.inviter_id || null;
  } catch (error) {
    console.error('Error in getInvitedBy:', error);
    return null;
  }
}
