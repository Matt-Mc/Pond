import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase } from './supabase';
import { Post, Profile, ProfileSettings, Reaction } from '../types/database';
import { showAlert } from './alerts';

interface UserData {
  profile: Profile | null;
  profileSettings: ProfileSettings | null;
  caughtUpThrough: string | null;
  posts: Post[];
  personalPonds: { id: string; name: string; recipient_ids: string[] }[];
  reactions: Reaction[];
  friendships: { friends: string[]; pendingRequests: { sent: string[]; received: string[] } };
  exportDate: string;
}

export async function exportUserData(userId: string): Promise<UserData> {
  const [prof, sett, posts, ponds, cp, reacts, frs] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('profile_settings').select('*').eq('user_id', userId).single(),
    supabase.from('posts').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('personal_pond_choices').select('id,name,recipient_ids').eq('owner_id', userId),
    supabase.from('catchup_checkpoints').select('read_through').eq('user_id', userId).maybeSingle(),
    supabase.from('post_reactions').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('friendships').select('*').or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`),
  ]);
  if (ponds.error && !['42P01', 'PGRST205'].includes(ponds.error.code)) throw ponds.error;
  if (cp.error && !['42P01', 'PGRST205'].includes(cp.error.code)) throw cp.error;

  const friends: string[] = [], sent: string[] = [], received: string[] = [];
  for (const f of frs.data || []) {
    const other = f.user_id_1 === userId ? f.user_id_2 : f.user_id_1;
    if (f.status === 'accepted') friends.push(other);
    else if (f.status === 'pending') (f.requester_id === userId ? sent : received).push(other);
  }
  return {
    profile: prof.data || null, profileSettings: sett.data || null,
    caughtUpThrough: cp.data?.read_through || null,
    posts: posts.data || [], personalPonds: ponds.data || [], reactions: reacts.data || [],
    friendships: { friends, pendingRequests: { sent, received } },
    exportDate: new Date().toISOString(),
  };
}

export async function downloadUserDataAsJson(userId: string, displayName = 'user'): Promise<void> {
  const json = JSON.stringify(await exportUserData(userId), null, 2);
  const fileName = `pond-data-${displayName}-${new Date().toISOString().split('T')[0]}.json`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    return;
  }
  try {
    if (!(await Sharing.isAvailableAsync())) {
      showAlert('Sharing Not Available', 'File sharing is not available on this device. Please try on another device or use the web version.');
      return;
    }
    const fileUri = `${(FileSystem as any).cacheDirectory}${fileName}`;
    await (FileSystem as any).writeAsStringAsync(fileUri, json, { encoding: (FileSystem as any).EncodingType.UTF8 });
    await Sharing.shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: 'Save Your Pond Data', UTI: 'public.json' });
  } catch (e) {
    console.error('Error exporting data on mobile:', e);
    showAlert('Export Failed', 'Failed to export your data. Please try again.');
    throw e;
  }
}
