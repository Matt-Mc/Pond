export interface EventFields {
  event_title?: string | null;
  event_starts_at?: string | null;
  event_ends_at?: string | null;
  event_location?: string | null;
  event_timezone?: string | null;
  event_cancelled?: boolean;
}

export interface Post extends EventFields {
  recipient_ids?: string[] | null;
  id: string;
  user_id: string;
  content: string;
  image_url?: string | string[];
  is_pinned?: boolean;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export type RsvpStatus = 'going' | 'maybe' | 'not_going';
export interface EventRsvp { post_id: string; user_id: string; status: RsvpStatus; }

export interface Profile {
  id: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  banner_colour?: BannerColour;
  created_at: string;
  updated_at: string;
}

export type BannerColour = 'pond' | 'sky' | 'lilac' | 'peach' | 'rose' | 'slate';

export interface ProfileSettings {
  id: string;
  user_id: string;
  show_own_posts_in_feed: boolean;
  show_email: boolean;
  notifications_enabled: boolean;
  notify_friend_requests: boolean;
  notify_comments: boolean;
  created_at: string;
  updated_at: string;
}

export type NotificationSettings = Pick<
  ProfileSettings,
  'notifications_enabled' | 'notify_friend_requests' | 'notify_comments'
>;

export type NotificationType =
  | 'friend_request_received'
  | 'friend_request_accepted'
  | 'comment';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body?: string;
  data?: {
    friendship_id?: string;
    requester_id?: string;
    friend_id?: string;
    post_id?: string;
    comment_id?: string;
    commenter_id?: string;
  };
  is_read: boolean;
  created_at: string;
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

export interface PostingHistory {
  id: string;
  user_id: string;
  post_date: string; // Date string in format YYYY-MM-DD
  post_count: number;
  created_at: string;
  updated_at: string;
}

export interface ContributionDay {
  date: string; // YYYY-MM-DD format
  count: number;
  level: 0 | 1; // Binary: 0 = no posts, 1 = posted
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  user_display_name: string;
  user_avatar_url?: string;
  content: string;
  created_at: string;
}

export interface PostCommentPreview {
  comments: Comment[];
  totalCount: number;
}
