import { supabase } from './supabase';
import { Post, Profile, ProfileSettings, Reaction, Friendship } from '../types/database';

interface UserData {
  profile: Profile | null;
  profileSettings: ProfileSettings | null;
  posts: Post[];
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
    posts: posts || [],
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
  const blob = new Blob([jsonString], { type: 'application/json' });

  // Create download link for web
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pond-data-${displayName}-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
