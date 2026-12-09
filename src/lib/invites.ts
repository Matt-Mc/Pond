import { supabase } from './supabase';

export interface InviteCode {
  id: string; user_id: string; code: string; created_at: string;
  uses_count: number; max_uses: number | null; expires_at: string | null; is_active: boolean;
}
export interface UserReferral {
  id: string; inviter_id: string; invitee_id: string; invite_code_id: string; invited_at: string; signup_completed_at: string | null;
}
export interface UserReferralWithProfile extends UserReferral {
  invitee_profile?: { display_name: string; avatar_url: string | null };
}
export interface InviteStats { successful_signups: number; invite_rank: number }
export interface ValidatedInviteCode { id: string; code: string; uses_count: number; max_uses: number | null; expires_at: string | null }
export interface TopInviter { user_id: string; display_name: string; avatar_url: string | null; successful_signups: number }

export async function getOrCreateInviteCode(userId: string): Promise<InviteCode | null> {
  try {
    const { data: existing, error: fe } = await supabase
      .from('invite_codes').select('*').eq('user_id', userId).eq('is_active', true)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (fe) throw fe;
    if (existing) return existing;
    const { data: code, error: ce } = await supabase.rpc('generate_invite_code', { target_user_id: userId });
    if (ce) throw ce;
    const { data: created, error: ie } = await supabase.from('invite_codes').insert({ user_id: userId, code }).select().single();
    if (ie) throw ie;
    return created;
  } catch (e) { console.error('Error in getOrCreateInviteCode:', e); return null; }
}

export async function getUserReferrals(userId: string): Promise<UserReferralWithProfile[]> {
  try {
    const { data, error } = await supabase.rpc('get_user_referrals', { target_user_id: userId });
    if (error) throw error;
    return (data || []).map((r: any) => ({
      id: r.id, inviter_id: r.inviter_id, invitee_id: r.invitee_id, invite_code_id: r.invite_code_id,
      invited_at: r.invited_at, signup_completed_at: r.signup_completed_at,
      invitee_profile: { display_name: r.invitee_display_name || 'Unknown User', avatar_url: r.invitee_avatar_url || null },
    }));
  } catch (e) { console.error('Error in getUserReferrals:', e); return []; }
}

export async function getUserInviteStats(userId: string): Promise<InviteStats> {
  try {
    const { data, error } = await supabase.rpc('get_invite_stats', { target_user_id: userId });
    if (error) throw error;
    const s = data?.[0];
    return { successful_signups: s?.successful_signups || 0, invite_rank: s?.invite_rank || 0 };
  } catch (e) { console.error('Error in getUserInviteStats:', e); return { successful_signups: 0, invite_rank: 0 }; }
}

export async function getTopInviters(limit = 10): Promise<TopInviter[]> {
  try {
    const { data, error } = await supabase.rpc('get_top_inviters', { max_limit: limit });
    if (error) throw error;
    return (data || []).map((x: any) => ({
      user_id: x.user_id, display_name: x.display_name || 'Unknown User',
      avatar_url: x.avatar_url, successful_signups: x.successful_signups,
    }));
  } catch (e) { console.error('Error in getTopInviters:', e); return []; }
}

export function generateInviteUrl(code: string): string {
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://pondsocial.ca';
  return `${origin}/invite/${code}`;
}

export function formatInviteCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
