import { generateInviteUrl, getOrCreateInviteCode } from './invites';
import { supabase } from './supabase';

export interface InvitePreview {
  inviter_name: string;
  personal: boolean;
  own_invite: boolean;
}

export function isInvitePreview(value: unknown): value is InvitePreview {
  return typeof value === 'object' && value !== null
    && 'inviter_name' in value && typeof value.inviter_name === 'string'
    && 'personal' in value && typeof value.personal === 'boolean'
    && 'own_invite' in value && typeof value.own_invite === 'boolean';
}

type AcceptedInvite =
  | { kind: 'pending' }
  | { kind: 'general'; inviterId: string }
  | { kind: 'moment'; inviterId: string; postId: string | null };

export function readAcceptedInvite(value: unknown): AcceptedInvite {
  if (typeof value === 'object' && value !== null && 'connection_status' in value) {
    if (value.connection_status === 'pending') return { kind: 'pending' };
    if (value.connection_status === 'accepted' && 'inviter_id' in value && typeof value.inviter_id === 'string') {
      if ('is_targeted' in value && value.is_targeted === false) {
        return { kind: 'general', inviterId: value.inviter_id };
      }
      if ('is_targeted' in value && value.is_targeted === true && 'target_post_id' in value
          && (value.target_post_id === null || typeof value.target_post_id === 'string')) {
        return { kind: 'moment', inviterId: value.inviter_id, postId: value.target_post_id };
      }
    }
  }
  throw new Error('Unexpected invitation response');
}

export async function canInviteToMoment(userId: string, postId: string): Promise<boolean> {
  const { data, error } = await supabase.from('posts').select('pond_id,recipient_ids')
    .eq('id', postId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data?.pond_id === null && data.recipient_ids === null;
}

export async function createMomentInvite(userId: string, postId: string): Promise<string> {
  const code = await getOrCreateInviteCode(userId);
  if (!code) throw new Error('Invite code unavailable');
  const { data, error } = await supabase.rpc('create_moment_invite', { p_code_id: code.id, p_post_id: postId });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('Invite link unavailable');
  return generateInviteUrl(data);
}
