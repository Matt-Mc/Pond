export interface Post {
  id: string;
  user_id: string;
  content: string;
  image_url?: string | string[];
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface Profile {
  id: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  show_own_posts_in_feed?: boolean;
  show_email?: boolean;
  hide_discord_button?: boolean;
  hide_friend_count?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileSettings {
  id: string;
  user_id: string;
  show_own_posts_in_feed: boolean;
  show_email: boolean;
  created_at: string;
  updated_at: string;
}

export interface PostWithProfile extends Post {
  profiles: Profile;
}

export interface Reaction {
  id: string;
  post_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface ReactionGroup {
  emoji: string;
  count: number;
  userHasReacted: boolean;
  users: string[]; // user_ids who reacted with this emoji
  recentUserNames?: string[]; // display names of the most recent 5 users
}

export interface Friendship {
  id: string;
  user_id_1: string;
  user_id_2: string;
  requester_id: string;
  status: 'pending' | 'accepted';
  created_at: string;
  updated_at: string;
}
