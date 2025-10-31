-- Migration: Add Interface Settings to Existing Tables
-- Description: Adds hide_discord_button and hide_friend_count to existing tables
-- Date: 2025-10-31
-- Note: profile_settings table already exists with show_own_posts_in_feed and show_email

-- ============================================================================
-- ADD NEW COLUMNS
-- ============================================================================

-- Add hide_discord_button to existing profile_settings table
ALTER TABLE profile_settings ADD COLUMN IF NOT EXISTS hide_discord_button BOOLEAN DEFAULT false;

-- Add hide_friend_count to profiles table (stays public so others can check visibility preference)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS hide_friend_count BOOLEAN DEFAULT false;

-- ============================================================================
-- REMOVE COLUMNS FROM WRONG TABLE (if they exist)
-- ============================================================================

-- Remove show_own_posts_in_feed from profiles if it exists there (should be in profile_settings)
ALTER TABLE profiles DROP COLUMN IF EXISTS show_own_posts_in_feed;

-- Remove hide_discord_button from profiles if it exists there (should be in profile_settings)
-- This handles the case where it was added in the previous commit
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles'
        AND column_name = 'hide_discord_button'
    ) THEN
        -- First migrate any existing data to profile_settings
        UPDATE profile_settings ps
        SET hide_discord_button = p.hide_discord_button
        FROM profiles p
        WHERE ps.user_id = p.id
        AND p.hide_discord_button IS NOT NULL;

        -- Then remove the column from profiles
        ALTER TABLE profiles DROP COLUMN hide_discord_button;
    END IF;
END $$;

-- ============================================================================
-- ADD COMMENTS
-- ============================================================================

COMMENT ON COLUMN profile_settings.hide_discord_button IS 'Whether to hide the floating Discord community button';
COMMENT ON COLUMN profiles.hide_friend_count IS 'Whether to hide friend count on user profile';

-- ============================================================================
-- ENSURE RLS POLICIES EXIST
-- ============================================================================

-- Enable RLS on profile_settings if not already enabled
ALTER TABLE profile_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts) and recreate them
DROP POLICY IF EXISTS "Users can view their own settings" ON profile_settings;
DROP POLICY IF EXISTS "Users can insert their own settings" ON profile_settings;
DROP POLICY IF EXISTS "Users can update their own settings" ON profile_settings;
DROP POLICY IF EXISTS "Users can delete their own settings" ON profile_settings;

-- Create RLS policies for profile_settings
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
