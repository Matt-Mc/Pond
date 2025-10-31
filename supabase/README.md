# Supabase Migrations

This directory contains SQL migration files for the Pond application's Supabase database.

## Applying Migrations

Since this project doesn't use the Supabase CLI locally, migrations should be applied through the Supabase Dashboard:

1. Log in to your [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Navigate to the SQL Editor
4. Copy the contents of the migration file you want to apply
5. Paste and run it in the SQL Editor

## Migration Files

- `20251031_create_profile_settings_table.sql` - Creates a separate `profile_settings` table for user-specific private settings with RLS policies

## Profile Settings Table

The `profile_settings` table stores user preferences that should only be accessible by the user who owns them:

- `show_own_posts_in_feed` - Whether to show user's own posts in their feed
- `show_email` - Whether to show email on the user's profile

### Row Level Security (RLS)

The table has strict RLS policies:
- Users can only SELECT their own settings
- Users can only INSERT their own settings
- Users can only UPDATE their own settings
- Users can only DELETE their own settings

This ensures privacy and security of user settings, unlike the `profiles` table which is readable by any authenticated user.

## Rollback

If you need to rollback the profile_settings migration:

```sql
-- Rollback: Add columns back to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS show_own_posts_in_feed BOOLEAN DEFAULT true;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS show_email BOOLEAN DEFAULT false;

-- Migrate data back
UPDATE profiles p
SET
    show_own_posts_in_feed = ps.show_own_posts_in_feed,
    show_email = ps.show_email
FROM profile_settings ps
WHERE p.id = ps.user_id;

-- Drop the profile_settings table
DROP TRIGGER IF EXISTS on_profile_created ON profiles;
DROP FUNCTION IF EXISTS create_profile_settings_for_new_profile();
DROP TABLE IF EXISTS profile_settings;
```
