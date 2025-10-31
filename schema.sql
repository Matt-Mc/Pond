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

-- Profiles Table
-- Stores user profile information (publicly viewable)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    avatar_url TEXT,
    bio TEXT,
    hide_friend_count BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Profile Settings Table
-- Stores private user settings (only viewable by the user)
CREATE TABLE profile_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    show_own_posts_in_feed BOOLEAN DEFAULT false,
    show_email BOOLEAN DEFAULT false,
    hide_discord_button BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_settings UNIQUE (user_id)
);

-- Posts Table
-- Stores user posts with optional images
CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    image_url TEXT, -- Can store single URL or JSON array of URLs
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Friendships Table
-- Manages friend relationships between users
CREATE TABLE friendships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id_1 UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    user_id_2 UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    requester_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Ensure no duplicate friendships (regardless of order)
    CONSTRAINT unique_friendship UNIQUE (user_id_1, user_id_2),
    -- Ensure users can't be friends with themselves
    CONSTRAINT no_self_friendship CHECK (user_id_1 != user_id_2),
    -- Ensure user_id_1 is always less than user_id_2 for consistency
    CONSTRAINT ordered_user_ids CHECK (user_id_1 < user_id_2)
);

-- Post Reactions Table
-- Stores emoji reactions to posts
CREATE TABLE post_reactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    emoji TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- One reaction per user per post per emoji
    CONSTRAINT unique_user_post_emoji UNIQUE (post_id, user_id, emoji)
);

-- Admin Users Table
-- Tracks which users have admin privileges
CREATE TABLE admin_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_admin_user UNIQUE (user_id),
    CONSTRAINT unique_admin_email UNIQUE (email)
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Profiles
CREATE INDEX idx_profiles_display_name ON profiles(display_name);
CREATE INDEX idx_profiles_created_at ON profiles(created_at);

-- Profile Settings
CREATE INDEX idx_profile_settings_user_id ON profile_settings(user_id);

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

-- Profile Settings updated_at trigger
CREATE TRIGGER update_profile_settings_updated_at
    BEFORE UPDATE ON profile_settings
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
ALTER TABLE profile_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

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

-- Profile Settings Policies
CREATE POLICY "Users can view their own settings"
    ON profile_settings FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own settings"
    ON profile_settings FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own settings"
    ON profile_settings FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own settings"
    ON profile_settings FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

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

-- ============================================================================
-- STORAGE BUCKETS (Supabase specific)
-- ============================================================================

-- Note: Storage buckets are typically created via Supabase dashboard or API
-- This is documentation of the expected bucket structure:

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

-- Storage policies would need to be configured to:
-- 1. Allow users to upload to their own userId folder
-- 2. Allow authenticated users to read all files
-- 3. Allow users to delete only their own files

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE profiles IS 'User profile information including display name, avatar, and bio (publicly viewable)';
COMMENT ON TABLE profile_settings IS 'Private user settings only viewable by the user themselves';
COMMENT ON TABLE posts IS 'User posts with optional single or multiple images';
COMMENT ON TABLE friendships IS 'Friend relationships between users with pending/accepted status';
COMMENT ON TABLE post_reactions IS 'Emoji reactions to posts';
COMMENT ON TABLE admin_users IS 'Administrative users with elevated privileges';

COMMENT ON COLUMN profiles.hide_friend_count IS 'Whether to hide friend count on user profile';
COMMENT ON COLUMN profile_settings.show_own_posts_in_feed IS 'Whether user wants to see their own posts in the feed';
COMMENT ON COLUMN profile_settings.show_email IS 'Whether to show email in profile (privacy setting)';
COMMENT ON COLUMN profile_settings.hide_discord_button IS 'Whether to hide the floating Discord community button';
COMMENT ON COLUMN posts.image_url IS 'Can store single URL string or JSON array of URL strings';
COMMENT ON COLUMN friendships.requester_id IS 'User who initiated the friendship request';
COMMENT ON COLUMN friendships.status IS 'Friendship status: pending or accepted';

-- ============================================================================
-- INITIAL DATA (Optional)
-- ============================================================================

-- Example: Insert a system admin (update with actual user ID after first user signs up)
-- INSERT INTO admin_users (user_id, email)
-- VALUES ('your-user-uuid-here', 'admin@example.com');
