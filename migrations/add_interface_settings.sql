-- Migration: Add Interface Settings to Profiles Table
-- Description: Adds hide_discord_button and hide_friend_count columns to profiles table
-- Date: 2025-10-31

-- Add new columns to profiles table
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS hide_discord_button BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS hide_friend_count BOOLEAN DEFAULT false;

-- Add comments for new columns
COMMENT ON COLUMN profiles.hide_discord_button IS 'Whether to hide the floating Discord community button';
COMMENT ON COLUMN profiles.hide_friend_count IS 'Whether to hide friend count on user profile';
