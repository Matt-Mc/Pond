import { supabase } from './supabase';
import { Post, Profile, ProfileSettings, Reaction, Friendship } from '../types/database';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { showAlert } from './alerts';

interface UserData {
  profile: Profile | null;
  profileSettings: ProfileSettings | null;
  caughtUpThrough: string | null;
  posts: Post[];
  personalPonds: { id: string; name: string; recipient_ids: string[] }[];
  reactions: Reaction[];
  friendships: {
    friends: string[];
    pendingRequests: { sent: string[]; received: string[] };
  };
  exportDate: string;
}

/**
 * Exports all user data from the database
 * Only includes the user's own data, not other users' personal information
 */
export async function exportUserData(userId: string): Promise<UserData> {
  // Fetch profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (profileError && profileError.code !== 'PGRST116') {
    console.error('Error fetching profile:', profileError);
  }

  // Fetch profile settings
  const { data: profileSettings, error: settingsError } = await supabase
    .from('profile_settings')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (settingsError && settingsError.code !== 'PGRST116') {
    console.error('Error fetching profile settings:', settingsError);
  }

  // Fetch user's posts
  const { data: posts, error: postsError } = await supabase
    .from('posts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (postsError) {
    console.error('Error fetching posts:', postsError);
  }

  const { data: personalPonds, error: pondError } = await supabase.from('personal_pond_choices')
    .select('id,name,recipient_ids').eq('owner_id', userId);
  // Older installations have no Ponds to include yet.
  if (pondError && !['42P01', 'PGRST205'].includes(pondError.code)) throw pondError;

  const checkpoint = await supabase.from('catchup_checkpoints').select('read_through').eq('user_id', userId).maybeSingle();
  if (checkpoint.error && !['42P01', 'PGRST205'].includes(checkpoint.error.code)) throw checkpoint.error;

  // Fetch user's reactions (reactions they made on any posts)
  const { data: reactions, error: reactionsError } = await supabase
    .from('post_reactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (reactionsError) {
    console.error('Error fetching reactions:', reactionsError);
  }

  // Fetch friendships
  const { data: friendships, error: friendshipsError } = await supabase
    .from('friendships')
    .select('*')
    .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`);

  if (friendshipsError) {
    console.error('Error fetching friendships:', friendshipsError);
  }

  // Process friendships into a more readable format
  const friends: string[] = [];
  const pendingSent: string[] = [];
  const pendingReceived: string[] = [];

  if (friendships) {
    for (const friendship of friendships) {
      const otherUserId = friendship.user_id_1 === userId
        ? friendship.user_id_2
        : friendship.user_id_1;

      if (friendship.status === 'accepted') {
        friends.push(otherUserId);
      } else if (friendship.status === 'pending') {
        if (friendship.requester_id === userId) {
          pendingSent.push(otherUserId);
        } else {
          pendingReceived.push(otherUserId);
        }
      }
    }
  }

  return {
    profile: profile || null,
    profileSettings: profileSettings || null,
    caughtUpThrough: checkpoint.data?.read_through || null,
    posts: posts || [],
    personalPonds: personalPonds || [],
    reactions: reactions || [],
    friendships: {
      friends,
      pendingRequests: {
        sent: pendingSent,
        received: pendingReceived,
      },
    },
    exportDate: new Date().toISOString(),
  };
}

/**
 * Downloads user data as a JSON file
 * Works cross-platform (Web and Mobile)
 */
export async function downloadUserDataAsJson(userId: string, displayName: string = 'user'): Promise<void> {
  const userData = await exportUserData(userId);
  const jsonString = JSON.stringify(userData, null, 2);
  const fileName = `pond-data-${displayName}-${new Date().toISOString().split('T')[0]}.json`;

  if (Platform.OS === 'web') {
    // Web: Use DOM APIs to trigger download
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } else {
    // Mobile: Use Expo FileSystem and Sharing
    try {
      // Check if sharing is available on this device
      const isAvailable = await Sharing.isAvailableAsync();

      if (!isAvailable) {
        showAlert(
          'Sharing Not Available',
          'File sharing is not available on this device. Please try on another device or use the web version.'
        );
        return;
      }

      // Write file to cache directory
      const fileUri = `${(FileSystem as any).cacheDirectory}${fileName}`;
      await (FileSystem as any).writeAsStringAsync(fileUri, jsonString, {
        encoding: (FileSystem as any).EncodingType.UTF8,
      });

      // Share the file
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'Save Your Pond Data',
        UTI: 'public.json',
      });

      // Note: File will be cleaned up automatically from cache
    } catch (error: any) {
      console.error('Error exporting data on mobile:', error);
      showAlert(
        'Export Failed',
        'Failed to export your data. Please try again.'
      );
      throw error;
    }
  }
}
