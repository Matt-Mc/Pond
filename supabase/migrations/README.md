# Supabase Migrations

This directory contains SQL migrations for the Pond application's Supabase database.

## Applying Migrations

To apply these migrations to your Supabase database:

### Option 1: Using the Supabase Dashboard (Recommended)

1. Go to your Supabase project dashboard
2. Navigate to the **SQL Editor** section
3. Open the migration file (`001_count_user_friends.sql`)
4. Copy the SQL code
5. Paste it into the SQL Editor
6. Click **Run** to execute the migration

### Option 2: Using Supabase CLI

If you have the Supabase CLI installed:

```bash
# Initialize Supabase in your project (if not already done)
supabase init

# Link to your remote project
supabase link --project-ref your-project-ref

# Apply the migration
supabase db push
```

## Migration Details

### 001_count_user_friends.sql

**Purpose**: Fixes the friend count bug on user profiles

**What it does**:
- Creates a PostgreSQL function `count_user_friends(target_user_id UUID)`
- This function counts all accepted friendships for a given user
- Uses `SECURITY DEFINER` to bypass Row Level Security (RLS) restrictions
- Grants execution permission to authenticated users

**Why it's needed**:
The original implementation queried the friendships table directly from the client. Due to RLS policies, when viewing another user's profile, the query could only see friendships involving the currently logged-in user, not all of the target user's friendships. This caused the friend count to always show as 1 (if you're friends) or 0 (if you're not friends), regardless of the actual number of friends the user has.

The RPC function runs server-side with elevated privileges, allowing it to accurately count all friendships.

## Verifying the Migration

After applying the migration, you can test it by running this query in the SQL Editor:

```sql
-- Replace 'user-id-here' with an actual user ID from your profiles table
SELECT count_user_friends('user-id-here'::UUID);
```

This should return the correct number of friends for that user.
