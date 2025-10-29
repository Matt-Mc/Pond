-- Create a function to count a user's friends
-- This function bypasses RLS and can be called by any authenticated user
CREATE OR REPLACE FUNCTION count_user_friends(target_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  friend_count INTEGER;
BEGIN
  -- Count accepted friendships where the target user is involved
  SELECT COUNT(*)
  INTO friend_count
  FROM friendships
  WHERE status = 'accepted'
    AND (user_id_1 = target_user_id OR user_id_2 = target_user_id);

  RETURN friend_count;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION count_user_friends(UUID) TO authenticated;
