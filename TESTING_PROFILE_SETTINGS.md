# Testing Guide: Profile Settings Migration

This document outlines the testing steps required after migrating profile settings to a separate `profile_settings` table.

## Overview

We've separated user profile settings (`show_own_posts_in_feed`, `show_email`) from the public `profiles` table into a new private `profile_settings` table with strict Row Level Security (RLS) policies.

## Pre-Testing Setup

### 1. Apply the Migration

Before testing, you must apply the SQL migration to your Supabase database:

1. Log in to [Supabase Dashboard](https://app.supabase.com)
2. Navigate to SQL Editor
3. Copy and run: `/supabase/migrations/20251031_create_profile_settings_table.sql`
4. Verify the migration succeeded without errors

### 2. Verify Database Schema

Check that the migration created:
- ✅ New `profile_settings` table
- ✅ RLS policies on `profile_settings`
- ✅ Removed `show_own_posts_in_feed` and `show_email` columns from `profiles`
- ✅ Migrated existing data to `profile_settings`
- ✅ Trigger to auto-create settings for new profiles

## Test Cases

### Test 1: Settings Screen - Load Settings

**Steps:**
1. Log in to the app
2. Navigate to Profile → Settings

**Expected:**
- Settings screen loads without errors
- Avatar, bio, display name load correctly
- Privacy settings toggles load with correct values
- Feed settings toggle loads with correct value

**What it tests:**
- `SettingsScreen.tsx:39-75` - loadProfile function
- Queries both `profiles` and `profile_settings` tables correctly

---

### Test 2: Settings Screen - Save Settings

**Steps:**
1. In Settings screen, change:
   - Display name
   - Bio
   - Toggle "Show Email on Profile"
   - Toggle "Show My Posts in Feed"
2. Click "Save Changes"

**Expected:**
- Success message appears
- All changes are saved
- Refreshing the page shows the saved values

**What it tests:**
- `SettingsScreen.tsx:77-160` - handleSaveProfile function
- Updates to both `profiles` and `profile_settings` tables
- Error handling for partial failures

---

### Test 3: Feed Screen - Own Posts Visibility

**Steps:**
1. Go to Settings and enable "Show My Posts in Feed"
2. Navigate to Feed
3. Create a new post
4. Verify your post appears in feed
5. Go to Settings and disable "Show My Posts in Feed"
6. Navigate to Feed

**Expected:**
- When enabled: Your own posts appear in feed
- When disabled: Your own posts do NOT appear in feed

**What it tests:**
- `FeedScreen.tsx:87-98` - Queries `profile_settings` table
- Feed filtering based on user settings

---

### Test 4: Profile Screen - Email Visibility

**Steps:**
1. Go to Settings and enable "Show Email on Profile"
2. Navigate to your Profile
3. Verify email is displayed
4. Go to Settings and disable "Show Email on Profile"
5. Navigate to your Profile

**Expected:**
- When enabled: Email is visible on profile
- When disabled: Email is NOT visible on profile

**What it tests:**
- `ProfileScreen.tsx:121-156` - loadProfileData function
- Queries `profile_settings` for privacy settings

---

### Test 5: Data Export

**Steps:**
1. Go to Settings → Data & Privacy
2. Click "Download Your Data"
3. Open the downloaded JSON file

**Expected:**
- JSON file contains:
  - `profile` object with public data (display_name, avatar_url, bio)
  - `profileSettings` object with private settings (show_own_posts_in_feed, show_email)
  - All other user data (posts, reactions, friendships)

**What it tests:**
- `dataExport.ts:19-112` - Exports both profile and settings
- Data completeness and structure

---

### Test 6: RLS Policies - Settings Privacy

**Critical Security Test**

**Setup:**
1. Create two test accounts (User A and User B)
2. Log in as User A and note their user ID

**Steps:**
1. Log in as User B
2. Open browser console
3. Try to query User A's settings:
```javascript
const { data, error } = await supabase
  .from('profile_settings')
  .select('*')
  .eq('user_id', 'USER_A_ID');
console.log({ data, error });
```

**Expected:**
- Query returns empty data or policy error
- User B CANNOT see User A's settings

**What it tests:**
- RLS policies on `profile_settings` table
- User privacy and data security

---

### Test 7: New User Registration

**Steps:**
1. Create a new account
2. Complete signup
3. Navigate to Settings

**Expected:**
- Settings load with default values:
  - `show_own_posts_in_feed`: true
  - `show_email`: false
- No errors during profile creation

**What it tests:**
- Trigger function `create_profile_settings_for_new_profile()`
- Automatic settings creation for new profiles

---

### Test 8: Profiles Table - Public Access

**Steps:**
1. Log in as User A
2. View another user's profile (User B)
3. Verify you can see:
   - Display name
   - Avatar
   - Bio

**Expected:**
- Public profile data is visible
- Settings data (show_email, show_own_posts_in_feed) is NOT accessible from profiles table

**What it tests:**
- Profiles table remains accessible for public data
- Settings are properly separated and private

---

## Error Scenarios to Test

### Partial Update Failures

**Scenario:** Database connection issue during save

**Steps:**
1. Go to Settings
2. Make changes
3. Simulate network issue (e.g., disconnect internet briefly)
4. Click "Save Changes"

**Expected:**
- Clear error message
- User informed which update failed
- Data consistency maintained

---

## Database Verification Queries

Run these in Supabase SQL Editor to verify the migration:

### Check profile_settings table exists
```sql
SELECT * FROM profile_settings LIMIT 5;
```

### Verify RLS is enabled
```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE tablename = 'profile_settings';
```

### Check RLS policies exist
```sql
SELECT * FROM pg_policies
WHERE tablename = 'profile_settings';
```

### Verify data migration
```sql
-- Count should match number of profiles
SELECT
  (SELECT COUNT(*) FROM profiles) as profile_count,
  (SELECT COUNT(*) FROM profile_settings) as settings_count;
```

### Verify columns removed from profiles
```sql
SELECT column_name
FROM information_schema.columns
WHERE table_name = 'profiles'
AND column_name IN ('show_own_posts_in_feed', 'show_email');
-- Should return 0 rows
```

---

## Rollback Testing

If you need to rollback, test the rollback procedure:

1. Run the rollback SQL from `supabase/README.md`
2. Verify data is restored to profiles table
3. Test app functionality with old schema

---

## Performance Testing

### Load Time Comparison

**Before vs After:**
- Measure Settings screen load time
- Measure Profile screen load time
- Measure Feed screen load time

**Expected:**
- Minimal difference (< 50ms)
- Dual queries should be optimized

---

## Sign-Off Checklist

Before merging to production:

- [ ] All 8 test cases pass
- [ ] RLS policies verified secure
- [ ] No console errors in any screen
- [ ] Data export includes settings
- [ ] New user registration works
- [ ] Rollback procedure tested
- [ ] Performance is acceptable
- [ ] Code review completed

---

## Common Issues & Solutions

### Issue: "profile_settings not found" error

**Solution:** Migration not applied. Apply migration in Supabase Dashboard.

### Issue: Settings don't save

**Solution:** Check RLS policies allow INSERT/UPDATE for authenticated users.

### Issue: New users have no settings

**Solution:** Verify trigger `on_profile_created` exists and is enabled.

### Issue: Cannot see email visibility

**Solution:** Check that `show_email` is properly queried from `profile_settings`.

---

## Post-Deployment Monitoring

After deploying to production:

1. Monitor error logs for `profile_settings` related errors
2. Check database query performance
3. Verify no users report missing settings
4. Monitor RLS policy violations (should be 0)

---

## Support

If you encounter issues during testing:
1. Check Supabase logs in Dashboard
2. Review browser console for errors
3. Verify migration was applied correctly
4. Check RLS policies are active
