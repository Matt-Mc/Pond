-- Migration: Create Profile Settings Table and Reorganize Settings
-- Description: Moves private settings from profiles to a new profile_settings table with proper RLS
-- Date: 2025-10-31

-- ============================================================================
-- CREATE PROFILE SETTINGS TABLE
-- ============================================================================

-- Create the profile_settings table for private user settings
CREATE TABLE IF NOT EXISTS profile_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    show_own_posts_in_feed BOOLEAN DEFAULT false,
    hide_discord_button BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_settings UNIQUE (user_id)
);

-- Add index for user_id lookups
CREATE INDEX IF NOT EXISTS idx_profile_settings_user_id ON profile_settings(user_id);

-- Add trigger for automatic updated_at timestamp
CREATE TRIGGER update_profile_settings_updated_at
    BEFORE UPDATE ON profile_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS on profile_settings table
ALTER TABLE profile_settings ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for profile_settings (users can only access their own settings)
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

-- ============================================================================
-- MIGRATE EXISTING DATA
-- ============================================================================

-- Migrate show_own_posts_in_feed and hide_discord_button from profiles to profile_settings
-- (if these columns exist in profiles table)
DO $$
BEGIN
    -- Check if show_own_posts_in_feed exists in profiles
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles'
        AND column_name = 'show_own_posts_in_feed'
    ) THEN
        -- Migrate data to profile_settings
        INSERT INTO profile_settings (user_id, show_own_posts_in_feed, hide_discord_button)
        SELECT
            id as user_id,
            COALESCE(show_own_posts_in_feed, false),
            COALESCE(hide_discord_button, false)
        FROM profiles
        ON CONFLICT (user_id) DO UPDATE SET
            show_own_posts_in_feed = EXCLUDED.show_own_posts_in_feed,
            hide_discord_button = EXCLUDED.hide_discord_button;

        -- Remove migrated columns from profiles table
        ALTER TABLE profiles DROP COLUMN IF EXISTS show_own_posts_in_feed;
        ALTER TABLE profiles DROP COLUMN IF EXISTS hide_discord_button;
    END IF;
END $$;

-- ============================================================================
-- ENSURE HIDE_FRIEND_COUNT EXISTS IN PROFILES
-- ============================================================================

-- Add hide_friend_count to profiles if it doesn't exist (this stays in profiles as it needs to be publicly readable)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS hide_friend_count BOOLEAN DEFAULT false;

-- ============================================================================
-- ADD COMMENTS
-- ============================================================================

COMMENT ON TABLE profile_settings IS 'Private user settings only viewable by the user themselves';
COMMENT ON COLUMN profile_settings.show_own_posts_in_feed IS 'Whether user wants to see their own posts in the feed';
COMMENT ON COLUMN profile_settings.hide_discord_button IS 'Whether to hide the floating Discord community button';
COMMENT ON COLUMN profiles.hide_friend_count IS 'Whether to hide friend count on user profile';
