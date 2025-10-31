-- Create profile_settings table for user-specific private settings
-- This table stores settings that should only be accessible by the user who owns them

-- Create the profile_settings table
CREATE TABLE IF NOT EXISTS profile_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    show_own_posts_in_feed BOOLEAN DEFAULT true,
    show_email BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_profile_settings_user_id ON profile_settings(user_id);

-- Enable Row Level Security
ALTER TABLE profile_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for idempotency)
DROP POLICY IF EXISTS "Users can view their own settings" ON profile_settings;
DROP POLICY IF EXISTS "Users can insert their own settings" ON profile_settings;
DROP POLICY IF EXISTS "Users can update their own settings" ON profile_settings;
DROP POLICY IF EXISTS "Users can delete their own settings" ON profile_settings;

-- RLS Policies: Only the user can read/write their own settings
CREATE POLICY "Users can view their own settings"
    ON profile_settings
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own settings"
    ON profile_settings
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own settings"
    ON profile_settings
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own settings"
    ON profile_settings
    FOR DELETE
    USING (auth.uid() = user_id);

-- Migrate existing data from profiles table to profile_settings
-- This will create settings records for all existing profiles
INSERT INTO profile_settings (user_id, show_own_posts_in_feed, show_email, created_at, updated_at)
SELECT
    id as user_id,
    COALESCE(show_own_posts_in_feed, true) as show_own_posts_in_feed,
    COALESCE(show_email, false) as show_email,
    created_at,
    updated_at
FROM profiles
WHERE id NOT IN (SELECT user_id FROM profile_settings)
ON CONFLICT (user_id) DO NOTHING;

-- Remove the settings columns from profiles table
-- Note: If you want to keep these for backwards compatibility during transition,
-- comment out these lines and run them after verifying the app works
ALTER TABLE profiles DROP COLUMN IF EXISTS show_own_posts_in_feed;
ALTER TABLE profiles DROP COLUMN IF EXISTS show_email;

-- Create a function to automatically create profile_settings when a new profile is created
CREATE OR REPLACE FUNCTION create_profile_settings_for_new_profile()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO profile_settings (user_id, show_own_posts_in_feed, show_email)
    VALUES (NEW.id, true, false)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically create profile_settings for new profiles
DROP TRIGGER IF EXISTS on_profile_created ON profiles;
CREATE TRIGGER on_profile_created
    AFTER INSERT ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION create_profile_settings_for_new_profile();
