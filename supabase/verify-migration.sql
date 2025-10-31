-- Verification Queries for Profile Settings Migration
-- Run these in Supabase SQL Editor to verify the migration succeeded

-- 1. Check that profile_settings table exists and has data
SELECT 'profile_settings table check' as test, COUNT(*) as record_count
FROM profile_settings;

-- 2. Verify RLS is enabled
SELECT 'RLS enabled check' as test,
       tablename,
       rowsecurity as rls_enabled
FROM pg_tables
WHERE tablename = 'profile_settings';

-- 3. Check all RLS policies exist
SELECT 'RLS policies check' as test,
       policyname,
       cmd as operation,
       qual as using_expression
FROM pg_policies
WHERE tablename = 'profile_settings'
ORDER BY cmd;

-- 4. Verify columns were removed from profiles table
SELECT 'Profiles columns check' as test,
       column_name
FROM information_schema.columns
WHERE table_name = 'profiles'
  AND column_name IN ('show_own_posts_in_feed', 'show_email');
-- Should return 0 rows

-- 5. Verify trigger exists
SELECT 'Trigger check' as test,
       trigger_name,
       event_manipulation,
       action_timing
FROM information_schema.triggers
WHERE trigger_name = 'on_profile_created';

-- 6. Check data counts match
SELECT 'Data migration check' as test,
       'profiles' as table_name,
       COUNT(*) as count
FROM profiles
UNION ALL
SELECT 'Data migration check' as test,
       'profile_settings' as table_name,
       COUNT(*) as count
FROM profile_settings;
-- Counts should match

-- 7. Sample data check - verify settings exist for users
SELECT 'Sample data check' as test,
       ps.user_id,
       ps.show_own_posts_in_feed,
       ps.show_email,
       p.display_name
FROM profile_settings ps
LEFT JOIN profiles p ON p.id = ps.user_id
LIMIT 5;
