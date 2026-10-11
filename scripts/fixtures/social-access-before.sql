-- Policy and feed RPC snapshot inspected on Pond, 2026-10-11. No user data.
create policy "Users can accept friend requests" on public.friendships as PERMISSIVE for UPDATE to public using ((((auth.uid() = user_id_1) OR (auth.uid() = user_id_2)) AND (auth.uid() <> requester_id))) with check ((status = 'accepted'::text));
create policy "Users can delete their friendships" on public.friendships as PERMISSIVE for DELETE to public using (((auth.uid() = user_id_1) OR (auth.uid() = user_id_2)));
create policy "Users can send friend requests" on public.friendships as PERMISSIVE for INSERT to public with check (((auth.uid() = requester_id) AND ((auth.uid() = user_id_1) OR (auth.uid() = user_id_2))));
create policy "Users can view their friendships" on public.friendships as PERMISSIVE for SELECT to public using (((auth.uid() = user_id_1) OR (auth.uid() = user_id_2)));
create policy "Comments are viewable by authenticated users" on public.post_comments as PERMISSIVE for SELECT to authenticated using (true);
create policy "Comments follow post visibility" on public.post_comments as RESTRICTIVE for ALL to public using ((EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_comments.post_id)))) with check ((EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_comments.post_id))));
create policy "Users can create their own comments" on public.post_comments as PERMISSIVE for INSERT to authenticated with check ((auth.uid() = user_id));
create policy "Users can delete own comments or comments on their posts" on public.post_comments as PERMISSIVE for DELETE to authenticated using (((auth.uid() = user_id) OR (auth.uid() = ( SELECT posts.user_id
   FROM posts
  WHERE (posts.id = post_comments.post_id)))));
create policy "Anyone can view reactions" on public.post_reactions as PERMISSIVE for SELECT to public using (true);
create policy "Reactions follow post visibility" on public.post_reactions as RESTRICTIVE for ALL to public using ((EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_reactions.post_id)))) with check ((EXISTS ( SELECT 1
   FROM posts p
  WHERE (p.id = post_reactions.post_id))));
create policy "Users can add their own reactions" on public.post_reactions as PERMISSIVE for INSERT to public with check ((auth.uid() = user_id));
create policy "Users can delete their own reactions" on public.post_reactions as PERMISSIVE for DELETE to public using ((auth.uid() = user_id));
create policy "Events are visible to hosts and accepted friends" on public.posts as RESTRICTIVE for SELECT to public using (((event_title IS NULL) OR (user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM friendships f
  WHERE ((f.status = 'accepted'::text) AND (((f.user_id_1 = ( SELECT auth.uid() AS uid)) AND (f.user_id_2 = posts.user_id)) OR ((f.user_id_2 = ( SELECT auth.uid() AS uid)) AND (f.user_id_1 = posts.user_id))))))));
create policy "Posts are viewable by everyone" on public.posts as PERMISSIVE for SELECT to public using (true);
create policy "Users can delete their own posts" on public.posts as PERMISSIVE for DELETE to public using ((auth.uid() = user_id));
create policy "Users can insert their own posts" on public.posts as PERMISSIVE for INSERT to public with check ((auth.uid() = user_id));
create policy "Users can update their own posts" on public.posts as PERMISSIVE for UPDATE to public using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
CREATE OR REPLACE FUNCTION public.get_feed_page(p_offset integer, p_limit integer)
 RETURNS TABLE(id uuid, user_id uuid, content text, image_url text[], created_at timestamp with time zone, updated_at timestamp with time zone, profile_id uuid, profile_display_name text, profile_avatar_url text, profile_bio text, profile_created_at timestamp with time zone, profile_updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    viewer_id uuid := auth.uid();
    show_own_posts boolean := false;
    effective_offset integer := greatest(coalesce(p_offset, 0), 0);
    effective_limit integer := greatest(least(coalesce(p_limit, 10), 50), 1);
BEGIN
    IF viewer_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT coalesce(ps.show_own_posts_in_feed, false)
    INTO show_own_posts
    FROM public.profile_settings ps
    WHERE ps.user_id = viewer_id;

    RETURN QUERY
    WITH friend_ids AS (
        SELECT
            CASE
                WHEN f.user_id_1 = viewer_id THEN f.user_id_2
                ELSE f.user_id_1
            END AS friend_id
        FROM public.friendships f
        WHERE f.status = 'accepted'
          AND (f.user_id_1 = viewer_id OR f.user_id_2 = viewer_id)
    ),
    allowed_users AS (
        SELECT friend_id AS user_id FROM friend_ids
        UNION
        SELECT viewer_id WHERE show_own_posts OR NOT EXISTS (SELECT 1 FROM friend_ids)
    )
    SELECT
        p.id,
        p.user_id,
        p.content,
        p.image_url,
        p.created_at,
        p.updated_at,
        pr.id,
        pr.display_name,
        pr.avatar_url,
        pr.bio,
        pr.created_at,
        pr.updated_at
    FROM public.posts p
    INNER JOIN allowed_users au ON au.user_id = p.user_id
    INNER JOIN public.profiles pr ON pr.id = p.user_id
    ORDER BY p.created_at DESC
    OFFSET effective_offset
    LIMIT effective_limit;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_post_reaction_summaries(p_post_ids uuid[])
 RETURNS TABLE(post_id uuid, emoji text, count bigint, user_has_reacted boolean, recent_user_names text[])
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
    viewer_id uuid := auth.uid();
BEGIN
    IF viewer_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    RETURN QUERY
    WITH ranked_reactions AS (
        SELECT
            pr.post_id,
            pr.emoji,
            pr.user_id,
            pr.created_at,
            coalesce(p.display_name, 'Anonymous') AS display_name,
            row_number() OVER (
                PARTITION BY pr.post_id, pr.emoji
                ORDER BY pr.created_at DESC
            ) AS recent_rank
        FROM public.post_reactions pr
        LEFT JOIN public.profiles p ON p.id = pr.user_id
        WHERE pr.post_id = ANY(p_post_ids)
    )
    SELECT
        rr.post_id,
        rr.emoji,
        COUNT(*)::bigint AS count,
        bool_or(rr.user_id = viewer_id) AS user_has_reacted,
        coalesce(
            array_agg(rr.display_name ORDER BY rr.created_at DESC)
                FILTER (WHERE rr.recent_rank <= 5),
            ARRAY[]::text[]
        ) AS recent_user_names
    FROM ranked_reactions rr
    GROUP BY rr.post_id, rr.emoji;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_post_comments_batch(p_post_ids uuid[], p_limit_per_post integer DEFAULT 3)
 RETURNS TABLE(post_id uuid, id uuid, user_id uuid, content text, created_at timestamp with time zone, user_display_name text, user_avatar_url text, comment_count bigint)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
    effective_limit integer := greatest(least(coalesce(p_limit_per_post, 3), 20), 1);
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    RETURN QUERY
    WITH comment_counts AS (
        SELECT
            c.post_id,
            COUNT(*)::bigint AS comment_count
        FROM public.post_comments c
        WHERE c.post_id = ANY(p_post_ids)
        GROUP BY c.post_id
    ),
    ranked_comments AS (
        SELECT
            c.post_id,
            c.id,
            c.user_id,
            c.content,
            c.created_at,
            coalesce(p.display_name, 'Anonymous') AS user_display_name,
            p.avatar_url AS user_avatar_url,
            row_number() OVER (
                PARTITION BY c.post_id
                ORDER BY c.created_at DESC
            ) AS recent_rank
        FROM public.post_comments c
        LEFT JOIN public.profiles p ON p.id = c.user_id
        WHERE c.post_id = ANY(p_post_ids)
    )
    SELECT
        rc.post_id,
        rc.id,
        rc.user_id,
        rc.content,
        rc.created_at,
        rc.user_display_name,
        rc.user_avatar_url,
        coalesce(cc.comment_count, 0) AS comment_count
    FROM ranked_comments rc
    LEFT JOIN comment_counts cc ON cc.post_id = rc.post_id
    WHERE rc.recent_rank <= effective_limit
    ORDER BY rc.post_id, rc.created_at ASC;
END;
$function$
;
