-- Pond Database Schema DDL
-- PostgreSQL/Supabase Database Schema for Slow Social Media Platform

-- ============================================================================
-- EXTENSIONS
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pgcrypto for additional cryptographic functions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- TABLES
-- ============================================================================
CREATE TABLE public.admin_users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  granted_at timestamp with time zone NOT NULL DEFAULT now(),
  granted_by uuid,
  notes text,
  CONSTRAINT admin_users_pkey PRIMARY KEY (id),
  CONSTRAINT admin_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT admin_users_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES auth.users(id)
);
CREATE TABLE public.friendships (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id_1 uuid NOT NULL,
  user_id_2 uuid NOT NULL,
  status text NOT NULL CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text])),
  requester_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT friendships_pkey PRIMARY KEY (id),
  CONSTRAINT friendships_user_id_1_fkey FOREIGN KEY (user_id_1) REFERENCES auth.users(id),
  CONSTRAINT friendships_user_id_2_fkey FOREIGN KEY (user_id_2) REFERENCES auth.users(id),
  CONSTRAINT friendships_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES auth.users(id)
);
CREATE TABLE public.post_reactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  emoji text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT post_reactions_pkey PRIMARY KEY (id),
  CONSTRAINT post_reactions_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id),
  CONSTRAINT post_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.posts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  content text NOT NULL,
  image_url text[] CHECK (image_url IS NULL OR cardinality(image_url) <= 5),
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT posts_pkey PRIMARY KEY (id),
  CONSTRAINT posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.profile_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  show_own_posts_in_feed boolean DEFAULT true,
  show_email boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  hide_discord_button boolean DEFAULT false,
  notifications_enabled boolean DEFAULT true,
  notify_friend_requests boolean DEFAULT true,
  notify_comments boolean DEFAULT true,
  CONSTRAINT profile_settings_pkey PRIMARY KEY (id),
  CONSTRAINT profile_settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  display_name text,
  avatar_url text,
  bio text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  hide_friend_count boolean DEFAULT false,
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);

-- ============================================================================
-- INVITE SYSTEM TABLES
-- ============================================================================

-- Table to track invite codes (one permanent code per user)
CREATE TABLE public.invite_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  uses_count integer DEFAULT 0,
  max_uses integer DEFAULT NULL,  -- NULL means unlimited uses
  expires_at timestamp with time zone DEFAULT NULL,  -- NULL means never expires
  is_active boolean DEFAULT true,
  CONSTRAINT invite_codes_pkey PRIMARY KEY (id),
  CONSTRAINT invite_codes_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Table to track who invited whom (referral tracking)
CREATE TABLE public.user_referrals (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  inviter_id uuid NOT NULL,
  invitee_id uuid NOT NULL UNIQUE,  -- Each user can only be invited once
  invite_code_id uuid NOT NULL,
  invited_at timestamp with time zone NOT NULL DEFAULT now(),
  signup_completed_at timestamp with time zone,
  CONSTRAINT user_referrals_pkey PRIMARY KEY (id),
  CONSTRAINT user_referrals_inviter_id_fkey FOREIGN KEY (inviter_id)
    REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT user_referrals_invitee_id_fkey FOREIGN KEY (invitee_id)
    REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT user_referrals_invite_code_id_fkey FOREIGN KEY (invite_code_id)
    REFERENCES public.invite_codes(id) ON DELETE CASCADE,
  CONSTRAINT user_referrals_inviter_profile_fkey FOREIGN KEY (inviter_id)
    REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT user_referrals_invitee_profile_fkey FOREIGN KEY (invitee_id)
    REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Profiles
CREATE INDEX idx_profiles_display_name ON profiles(display_name);
CREATE INDEX idx_profiles_created_at ON profiles(created_at);

-- Posts
CREATE INDEX idx_posts_user_id ON posts(user_id);
CREATE INDEX idx_posts_created_at ON posts(created_at DESC);
CREATE INDEX idx_posts_user_created ON posts(user_id, created_at DESC);

-- Friendships
CREATE INDEX idx_friendships_user_id_1 ON friendships(user_id_1);
CREATE INDEX idx_friendships_user_id_2 ON friendships(user_id_2);
CREATE INDEX idx_friendships_status ON friendships(status);
CREATE INDEX idx_friendships_requester ON friendships(requester_id);
CREATE INDEX idx_friendships_user_status ON friendships(user_id_1, user_id_2, status);

-- Post Reactions
CREATE INDEX idx_reactions_post_id ON post_reactions(post_id);
CREATE INDEX idx_reactions_user_id ON post_reactions(user_id);
CREATE INDEX idx_reactions_emoji ON post_reactions(emoji);
CREATE INDEX idx_reactions_created_at ON post_reactions(created_at);

-- Admin Users
CREATE INDEX idx_admin_users_user_id ON admin_users(user_id);
CREATE INDEX idx_admin_users_email ON admin_users(email);

-- Invite Codes
CREATE INDEX idx_invite_codes_user_id ON invite_codes(user_id);
CREATE INDEX idx_invite_codes_code ON invite_codes(code);
CREATE INDEX idx_invite_codes_active ON invite_codes(is_active) WHERE is_active = true;

-- User Referrals
CREATE INDEX idx_user_referrals_inviter_id ON user_referrals(inviter_id);
CREATE INDEX idx_user_referrals_invitee_id ON user_referrals(invitee_id);
CREATE INDEX idx_user_referrals_signup_completed ON user_referrals(signup_completed_at)
  WHERE signup_completed_at IS NOT NULL;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Profiles updated_at trigger
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Posts updated_at trigger
CREATE TRIGGER update_posts_updated_at
    BEFORE UPDATE ON posts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Friendships updated_at trigger
CREATE TRIGGER update_friendships_updated_at
    BEFORE UPDATE ON friendships
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Admin Users updated_at trigger
CREATE TRIGGER update_admin_users_updated_at
    BEFORE UPDATE ON admin_users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_settings ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Public profiles are viewable by everyone"
    ON profiles FOR SELECT
    USING (true);

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id);

-- Posts Policies
CREATE POLICY "Posts are viewable by authenticated users"
    ON posts FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can create their own posts"
    ON posts FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own posts"
    ON posts FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own posts"
    ON posts FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- Friendships Policies
CREATE POLICY "Friendships viewable by involved users"
    ON friendships FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

CREATE POLICY "Users can create friendship requests"
    ON friendships FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users can update friendships they're involved in"
    ON friendships FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

CREATE POLICY "Users can delete friendships they're involved in"
    ON friendships FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

-- Post Reactions Policies
CREATE POLICY "Reactions are viewable by authenticated users"
    ON post_reactions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can create their own reactions"
    ON post_reactions FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reactions"
    ON post_reactions FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- Admin Users Policies
CREATE POLICY "Admin users viewable by admins only"
    ON admin_users FOR SELECT
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM admin_users WHERE user_id = auth.uid()
    ));

CREATE POLICY "Only admins can insert admin users"
    ON admin_users FOR INSERT
    TO authenticated
    WITH CHECK (EXISTS (
        SELECT 1 FROM admin_users WHERE user_id = auth.uid()
    ));

CREATE POLICY "Only admins can update admin users"
    ON admin_users FOR UPDATE
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM admin_users WHERE user_id = auth.uid()
    ));

CREATE POLICY "Only admins can delete admin users"
    ON admin_users FOR DELETE
    TO authenticated
    USING (EXISTS (
        SELECT 1 FROM admin_users WHERE user_id = auth.uid()
    ));

-- Profile Settings Policies
CREATE POLICY "Users can view their own profile settings"
    ON profile_settings FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile settings"
    ON profile_settings FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile settings"
    ON profile_settings FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- STORAGE BUCKETS (Supabase specific)
-- ============================================================================

-- Note: Storage buckets are typically created via Supabase dashboard or API
-- Below are the SECURITY POLICIES that should be applied to the buckets.

-- Bucket: post-images
--   - Public: false
--   - File size limit: 5MB
--   - Allowed MIME types: image/jpeg, image/png, image/gif, image/webp
--   - Path structure: {userId}/{filename}

-- Bucket: profile-pictures
--   - Public: false
--   - File size limit: 2MB
--   - Allowed MIME types: image/jpeg, image/png, image/webp
--   - Path structure: {userId}/{filename}

-- ============================================================================
-- STORAGE BUCKET SECURITY POLICIES
-- ============================================================================

-- -----------------------------------------------------------------------------
-- Storage Policies for 'post-images' bucket
-- -----------------------------------------------------------------------------

-- Policy: Authenticated users can view all post images
CREATE POLICY "Authenticated users can view post images"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'post-images');

-- Policy: Users can upload to their own folder in post-images
CREATE POLICY "Users can upload to their own post images folder"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'post-images'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Policy: Users can delete only their own post images
CREATE POLICY "Users can delete their own post images"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'post-images'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- -----------------------------------------------------------------------------
-- Storage Policies for 'profile-pictures' bucket
-- -----------------------------------------------------------------------------

-- Policy: Authenticated users can view all profile pictures
CREATE POLICY "Authenticated users can view profile pictures"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'profile-pictures');

-- Policy: Users can upload to their own folder in profile-pictures
CREATE POLICY "Users can upload to their own profile pictures folder"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'profile-pictures'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Policy: Users can delete only their own profile pictures
CREATE POLICY "Users can delete their own profile pictures"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'profile-pictures'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Note: If the above storage policies don't work via SQL, they need to be
-- created via the Supabase dashboard at:
-- https://app.supabase.com/project/{your-project-id}/storage/policies
-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE profiles IS 'User profile information including display name, avatar, and bio';
COMMENT ON TABLE posts IS 'User posts with optional single or multiple images';
COMMENT ON TABLE friendships IS 'Friend relationships between users with pending/accepted status';
COMMENT ON TABLE post_reactions IS 'Emoji reactions to posts';
COMMENT ON TABLE admin_users IS 'Administrative users with elevated privileges';
COMMENT ON TABLE invite_codes IS 'User invite codes for tracking referrals and building community';
COMMENT ON TABLE user_referrals IS 'Tracks who invited whom and signup completion status';

COMMENT ON COLUMN profiles.show_own_posts_in_feed IS 'Whether user wants to see their own posts in the feed';
COMMENT ON COLUMN profiles.show_email IS 'Whether to show email in profile (privacy setting)';
COMMENT ON COLUMN posts.image_url IS 'Can store single URL string or JSON array of URL strings';
COMMENT ON COLUMN friendships.requester_id IS 'User who initiated the friendship request';
COMMENT ON COLUMN friendships.status IS 'Friendship status: pending or accepted';
COMMENT ON COLUMN invite_codes.code IS 'Unique 8-character invite code (e.g., ABCD1234)';
COMMENT ON COLUMN invite_codes.max_uses IS 'Maximum number of times code can be used (NULL = unlimited)';
COMMENT ON COLUMN invite_codes.expires_at IS 'Expiration date for invite code (NULL = never expires)';
COMMENT ON COLUMN user_referrals.invitee_id IS 'User who was invited (unique constraint - one invite per user)';
COMMENT ON COLUMN user_referrals.signup_completed_at IS 'Timestamp when invitee completed signup';

-- Profile settings comments
COMMENT ON TABLE profile_settings IS 'User preferences for display and notifications';
COMMENT ON COLUMN profile_settings.notifications_enabled IS 'Master switch for all notifications (default: true)';
COMMENT ON COLUMN profile_settings.notify_friend_requests IS 'Receive notifications for friend requests (default: true)';
COMMENT ON COLUMN profile_settings.notify_comments IS 'Receive notifications for comments on posts (default: true)';
COMMENT ON COLUMN profile_settings.show_own_posts_in_feed IS 'Whether user wants to see their own posts in the feed';
COMMENT ON COLUMN profile_settings.show_email IS 'Whether to show email in profile (privacy setting)';
COMMENT ON COLUMN profile_settings.hide_discord_button IS 'Whether to hide Discord community button';

-- ============================================================================
-- INITIAL DATA (Optional)
-- ============================================================================

-- Example: Insert a system admin (update with actual user ID after first user signs up)
-- INSERT INTO admin_users (user_id, email)
-- VALUES ('your-user-uuid-here', 'admin@example.com');

-- ============================================================================
-- POSTING HISTORY TABLE
-- ============================================================================

-- Table to track daily posting activity for contribution chart
CREATE TABLE public.posting_history (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  post_date date NOT NULL,
  post_count integer DEFAULT 1,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT posting_history_pkey PRIMARY KEY (id),
  CONSTRAINT posting_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT posting_history_unique_user_date UNIQUE (user_id, post_date)
);

-- Index for efficient querying of posting history by user and date range
CREATE INDEX idx_posting_history_user_id ON posting_history(user_id);
CREATE INDEX idx_posting_history_post_date ON posting_history(post_date DESC);
CREATE INDEX idx_posting_history_user_date ON posting_history(user_id, post_date DESC);

-- Enable RLS
ALTER TABLE posting_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies - users can only view their own posting history
CREATE POLICY "Users can view their own posting history"
    ON posting_history FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Allow system to insert/update (via trigger)
CREATE POLICY "System can insert posting history"
    ON posting_history FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "System can update posting history"
    ON posting_history FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

-- Trigger to update updated_at
CREATE TRIGGER update_posting_history_updated_at
    BEFORE UPDATE ON posting_history
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- POSTING HISTORY FUNCTION AND TRIGGER
-- ============================================================================

-- Function to track posting activity when a post is created
CREATE OR REPLACE FUNCTION track_posting_activity()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert or update posting history for today
    INSERT INTO public.posting_history (user_id, post_date, post_count)
    VALUES (NEW.user_id, CURRENT_DATE, 1)
    ON CONFLICT (user_id, post_date)
    DO UPDATE SET 
        post_count = posting_history.post_count + 1,
        updated_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically track posting activity
CREATE TRIGGER track_post_creation
    AFTER INSERT ON posts
    FOR EACH ROW
    EXECUTE FUNCTION track_posting_activity();

-- Comment on table
COMMENT ON TABLE posting_history IS 'Tracks daily posting activity for binary contribution charts (posted vs not posted)';
COMMENT ON COLUMN posting_history.post_date IS 'The date (UTC) when the user posted';
COMMENT ON COLUMN posting_history.post_count IS 'Number of posts made on this date (displayed as binary: 0 or 1+ in UI)';

-- ============================================================================
-- POST COMMENTS TABLE
-- ============================================================================

-- Table to store comments on posts (flat, non-threaded)
CREATE TABLE public.post_comments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT post_comments_pkey PRIMARY KEY (id),
  CONSTRAINT post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE,
  CONSTRAINT post_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Indexes for efficient querying
CREATE INDEX idx_post_comments_post_id ON post_comments(post_id);
CREATE INDEX idx_post_comments_user_id ON post_comments(user_id);
CREATE INDEX idx_post_comments_created_at ON post_comments(created_at);

-- Enable RLS
ALTER TABLE post_comments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Comments are viewable by authenticated users"
    ON post_comments FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can create their own comments"
    ON post_comments FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own comments or comments on their posts"
    ON post_comments FOR DELETE
    TO authenticated
    USING (
        auth.uid() = user_id 
        OR auth.uid() = (SELECT user_id FROM posts WHERE id = post_id)
    );

-- Table comment
COMMENT ON TABLE post_comments IS 'Flat comments on posts (no threading)';
COMMENT ON COLUMN post_comments.content IS 'Comment text content';


-- ============================================================================
-- NOTIFICATIONS TABLE
-- ============================================================================

CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL,  -- 'friend_request_received', 'friend_request_accepted', 'comment'
  title text NOT NULL,
  body text,
  data jsonb,  -- Additional context (post_id, friend_id, etc.)
  is_read boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = false;

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own notifications"
    ON notifications FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
    ON notifications FOR UPDATE TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notifications"
    ON notifications FOR DELETE TO authenticated
    USING (auth.uid() = user_id);

-- Comment
COMMENT ON TABLE notifications IS 'In-app notifications for friend requests and comments';

-- ============================================================================
-- NOTIFICATION TRIGGERS
-- ============================================================================

-- Trigger for friend request received
CREATE OR REPLACE FUNCTION notify_friend_request_received()
RETURNS TRIGGER AS $$
DECLARE
  requester_name text;
  recipient_id uuid;
BEGIN
  IF NEW.status = 'pending' THEN
    -- Get requester's display name
    SELECT display_name INTO requester_name 
    FROM profiles WHERE id = NEW.requester_id;
    
    -- Determine recipient (the non-requester)
    recipient_id := CASE 
      WHEN NEW.user_id_1 = NEW.requester_id THEN NEW.user_id_2 
      ELSE NEW.user_id_1 
    END;
    
    -- Check if user wants notifications
    IF EXISTS (
      SELECT 1 FROM profile_settings ps 
      WHERE ps.user_id = recipient_id
      AND ps.notifications_enabled = true 
      AND ps.notify_friend_requests = true
    ) THEN
      INSERT INTO notifications (user_id, type, title, body, data)
      VALUES (
        recipient_id,
        'friend_request_received',
        'New Friend Request',
        COALESCE(requester_name, 'Someone') || ' sent you a friend request',
        jsonb_build_object('friendship_id', NEW.id, 'requester_id', NEW.requester_id)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_friend_request_received
  AFTER INSERT ON friendships
  FOR EACH ROW
  EXECUTE FUNCTION notify_friend_request_received();

-- Trigger for friend request accepted
CREATE OR REPLACE FUNCTION notify_friend_request_accepted()
RETURNS TRIGGER AS $$
DECLARE
  accepter_name text;
  accepter_id uuid;
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'accepted' THEN
    -- Determine who accepted (non-requester)
    accepter_id := CASE 
      WHEN NEW.user_id_1 = NEW.requester_id THEN NEW.user_id_2 
      ELSE NEW.user_id_1 
    END;
    
    SELECT display_name INTO accepter_name 
    FROM profiles WHERE id = accepter_id;
    
    -- Check if requester wants notifications
    IF EXISTS (
      SELECT 1 FROM profile_settings ps 
      WHERE ps.user_id = NEW.requester_id
      AND ps.notifications_enabled = true 
      AND ps.notify_friend_requests = true
    ) THEN
      INSERT INTO notifications (user_id, type, title, body, data)
      VALUES (
        NEW.requester_id,
        'friend_request_accepted',
        'Friend Request Accepted',
        COALESCE(accepter_name, 'Someone') || ' accepted your friend request',
        jsonb_build_object('friendship_id', NEW.id, 'friend_id', accepter_id)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_friend_request_accepted
  AFTER UPDATE ON friendships
  FOR EACH ROW
  EXECUTE FUNCTION notify_friend_request_accepted();

-- Trigger for new comments
CREATE OR REPLACE FUNCTION notify_new_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_owner_id uuid;
  commenter_name text;
BEGIN
  -- Get post owner
  SELECT user_id INTO post_owner_id FROM posts WHERE id = NEW.post_id;
  
  -- Don't notify if commenting on own post
  IF post_owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get commenter's name
  SELECT display_name INTO commenter_name 
  FROM profiles WHERE id = NEW.user_id;
  
  -- Check if post owner wants notifications
  IF EXISTS (
    SELECT 1 FROM profile_settings ps 
    WHERE ps.user_id = post_owner_id
    AND ps.notifications_enabled = true 
    AND ps.notify_comments = true
  ) THEN
    INSERT INTO notifications (user_id, type, title, body, data)
    VALUES (
      post_owner_id,
      'comment',
      'New Comment',
      COALESCE(commenter_name, 'Someone') || ' commented on your post',
      jsonb_build_object('post_id', NEW.post_id, 'comment_id', NEW.id, 'commenter_id', NEW.user_id)
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_new_comment
  AFTER INSERT ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_comment();

-- ============================================================================
-- PROFILE SETTINGS UPDATE FOR NOTIFICATIONS
-- ============================================================================

-- Add notification settings to profile_settings table
ALTER TABLE profile_settings ADD COLUMN IF NOT EXISTS notifications_enabled boolean DEFAULT true;
ALTER TABLE profile_settings ADD COLUMN IF NOT EXISTS notify_friend_requests boolean DEFAULT true;
ALTER TABLE profile_settings ADD COLUMN IF NOT EXISTS notify_comments boolean DEFAULT true;

-- Trigger to update updated_at for profile_settings
CREATE TRIGGER update_profile_settings_updated_at
    BEFORE UPDATE ON profile_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- INVITE CODE RLS POLICIES
-- ============================================================================

-- Enable RLS on invite tables
ALTER TABLE invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_referrals ENABLE ROW LEVEL SECURITY;

-- Invite Codes Policies
CREATE POLICY "Users can view their own invite codes"
    ON invite_codes FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own invite codes"
    ON invite_codes FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own invite codes"
    ON invite_codes FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

-- User Referrals Policies
CREATE POLICY "Users can view referrals they're involved in"
    ON user_referrals FOR SELECT
    TO authenticated
    USING (auth.uid() = inviter_id OR auth.uid() = invitee_id);

CREATE POLICY "Users can view all referrals for leaderboard"
    ON user_referrals FOR SELECT
    TO authenticated
    USING (true);  -- Allow viewing for leaderboard functionality

-- ============================================================================
-- MISSING RPC FUNCTIONS
-- ============================================================================

-- -----------------------------------------------------------------------------
-- Function: count_user_friends
-- Purpose: Count accepted friendships for a user
-- Uses SECURITY DEFINER to bypass RLS restrictions for accurate counting
-- Returns: Integer count of accepted friendships
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION count_user_friends(target_user_id uuid)
RETURNS integer AS $$
DECLARE
    friend_count integer;
BEGIN
    -- Count friendships where user is either user_id_1 or user_id_2 and status is 'accepted'
    SELECT COUNT(*)
    INTO friend_count
    FROM friendships
    WHERE (user_id_1 = target_user_id OR user_id_2 = target_user_id)
      AND status = 'accepted';

    RETURN friend_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------------------------------------------
-- Function: generate_invite_code
-- Purpose: Generate a unique 8-character invite code for a user
-- Uses SECURITY DEFINER to ensure unique code generation
-- Returns: 8-character uppercase alphanumeric code (e.g., ABCD1234)
-- Note: This function only generates the code string. The caller is responsible
-- for inserting it into the invite_codes table.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION generate_invite_code(target_user_id uuid)
RETURNS text AS $$
DECLARE
    new_code text;
    max_attempts integer := 100;
    attempt integer := 0;
    code_exists boolean;
BEGIN
    -- Try to generate a unique code (with collision handling)
    WHILE attempt < max_attempts LOOP
        attempt := attempt + 1;

        -- Generate 8-character code using random uppercase letters and numbers
        -- Format: 4 letters + 4 numbers for readability (e.g., ABCD1234)
        new_code := upper(substring(encode(gen_random_bytes(4), 'hex'), 1, 8));

        -- Ensure we have at least some letters for readability
        -- Replace numbers in first 4 positions with random letters
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 1, 1)) % 26)) FROM 1 FOR 1);
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 2, 1)) % 26)) FROM 2 FOR 1);
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 3, 1)) % 26)) FROM 3 FOR 1);
        new_code := overlay(new_code placing chr(65 + (ascii(substr(new_code, 4, 1)) % 26)) FROM 4 FOR 1);

        -- Check if this code already exists
        SELECT EXISTS(SELECT 1 FROM invite_codes WHERE code = new_code)
        INTO code_exists;

        -- If code is unique, return it
        IF NOT code_exists THEN
            RETURN new_code;
        END IF;
    END LOOP;

    -- If we couldn't generate a unique code after max_attempts, raise an error
    RAISE EXCEPTION 'Failed to generate unique invite code after % attempts', max_attempts;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------------------------------------------
-- Function: record_invite_referral
-- Purpose: Record a successful referral and update invite code usage count
-- Uses SECURITY DEFINER to bypass RLS (works for unconfirmed users)
-- Returns: boolean (true if successful, false if referral already exists)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_invite_referral(
    p_invite_code_id uuid,
    p_inviter_id uuid,
    p_invitee_id uuid
)
RETURNS boolean AS $$
BEGIN
    -- Check if referral already exists (each user can only be invited once)
    IF EXISTS (
        SELECT 1 FROM user_referrals
        WHERE invitee_id = p_invitee_id
    ) THEN
        RETURN false;
    END IF;

    -- Insert the new referral record
    INSERT INTO user_referrals (inviter_id, invitee_id, invite_code_id)
    VALUES (p_inviter_id, p_invitee_id, p_invite_code_id);

    -- Update the invite code's usage count
    UPDATE invite_codes
    SET uses_count = uses_count + 1
    WHERE id = p_invite_code_id;

    RETURN true;
EXCEPTION
    WHEN unique_violation THEN
        -- Handle race condition where two users try to use same code simultaneously
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------------------------------------------
-- Function: get_invite_stats
-- Purpose: Get invite statistics for a user
-- Uses SECURITY DEFINER to bypass RLS and calculate accurate rankings
-- Returns: Table with successful_signups count and invite_rank
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_invite_stats(target_user_id uuid)
RETURNS TABLE (
    successful_signups integer,
    invite_rank integer
) AS $$
DECLARE
    user_signup_count integer;
    user_rank integer;
BEGIN
    -- Count successful signups for the target user
    SELECT COUNT(*)
    INTO user_signup_count
    FROM user_referrals
    WHERE inviter_id = target_user_id
      AND signup_completed_at IS NOT NULL;

    -- Calculate user's rank based on successful signups
    -- Rank is determined by how many users have more successful signups
    -- Rank 1 = most successful, higher numbers = less successful
    SELECT COUNT(*) + 1
    INTO user_rank
    FROM (
        SELECT inviter_id, COUNT(*) as signup_count
        FROM user_referrals
        WHERE signup_completed_at IS NOT NULL
        GROUP BY inviter_id
        HAVING COUNT(*) > user_signup_count
    ) AS better_users;

    -- Return the results
    RETURN QUERY SELECT user_signup_count, user_rank;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------------------------------------------
-- Function: get_top_inviters
-- Purpose: Get top inviters for the leaderboard (database-side aggregation)
-- Uses SECURITY DEFINER to bypass RLS for accurate leaderboard data
-- Returns: Table of top inviters with profile information and signup counts
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_top_inviters(max_limit integer DEFAULT 10)
RETURNS TABLE (
    user_id uuid,
    display_name text,
    avatar_url text,
    successful_signups bigint
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.id as user_id,
        p.display_name,
        p.avatar_url,
        COUNT(ur.id) as successful_signups
    FROM profiles p
    INNER JOIN user_referrals ur ON p.id = ur.inviter_id
    WHERE ur.signup_completed_at IS NOT NULL
    GROUP BY p.id, p.display_name, p.avatar_url
    ORDER BY successful_signups DESC
    LIMIT max_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
