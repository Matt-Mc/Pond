# Pond codebase audit — October 11, 2026

**Implementation follow-up:** the initial review below is a historical snapshot. The live backend has since been inspected and the first batch of fixes implemented. See [fixes, deployment status, and remaining work](../docs/audit-fixes-2026-10-11.md). In particular, production already had reaction cascade/uniqueness, ordered unique friendships, profile provisioning, nonrecursive administrator reads, and retention schedules; their repository definitions were outdated.

The highest-priority work is authorization, authentication, and safe data deletion. There are also reproducible UI defects in reactions, comments, and account controls. No application code or deployed data was changed during this review.

## Scope and evidence

Reviewed the active navigation, authentication, feed, writing/drafts, events, reactions, comments, profiles, friendships, search, notifications, settings, exports, storage, service-worker configuration, checked-in SQL, and existing test coverage. Legacy backup files were not treated as active application code.

- TypeScript check: passed (`node node_modules/typescript/bin/tsc --noEmit`).
- Existing unit/database tests: all 16 passed across appearance, writing, feed, and events.
- Existing browser tests: writing, writing details, and events passed against a fresh local development preview with synthetic backend responses.
- Additional browser reproductions: emoji mouse dragging fails at 390px and 1280px widths; horizontal wheel input succeeds; reaction details show zero users despite a count of two; posting a comment hides the full-thread control without loading older comments.
- Additional isolated PostgreSQL checks using PGlite and extracted checked-in definitions: ordinary-post access by a stranger, unilateral accepted friendships, forged third-party friendships, duplicate reactions, recursive admin policies, reaction-blocked post deletion, and schema setup errors were reproduced.

**Limits:** the deployed Supabase schema, grants, buckets, scheduled jobs, response headers, and authentication settings were not inspected. Database findings describe the repository's definitions, not a claim that production necessarily has identical configuration. Browser tests used mocked network responses, so they do not validate the live backend. No native-device run, full production build, or dependency vulnerability scan was performed.

Priority: **P1** = security, data loss, or major setup failure; **P2** = broken user flow or important reliability defect. “Verified” means reproduced locally; “Code-confirmed” means a concrete defect traced in active source; “Verify deployment” means operational state is needed to determine exposure.

## Priority 1 — fix or verify before other feature work

### 1. Require the recipient's consent before accepting friendships

**Verified against checked-in SQL.** The INSERT policy only checks `requester_id`; it does not require `pending`, validate the requester as a participant, or prohibit self-friendship. The UPDATE policy allows either participant to change status. A user can insert an already-accepted relationship with another user, accept their own request, or forge a relationship between two other accounts. Event visibility and feed access trust these relationships.

**Update:** enforce pending creation, participant integrity, immutable endpoints/requester, recipient-only acceptance, and uniqueness of an unordered user pair. Test adversarial direct API calls, not just the UI.

Sources: [friendship table](../schema.sql#L28), [friendship policies](../schema.sql#L261), [event visibility](../supabase/migrations/20260905142439_lightweight_events.sql#L44).

### 2. Enforce ordinary-post privacy in the database

**Verified against checked-in SQL.** Ordinary posts have `USING (true)` for every authenticated user. The profile UI hides non-friends' posts, but direct table access can retrieve them. The event migration restricts events only; ordinary posts, their comments, and reactions remain accessible to strangers under the supplied rules.

**Update:** consistently require ownership or an accepted friendship for posts and related data, including RPC readers and images. Validate stranger, former-friend, owner, and friend cases. Database policies must implement the access model independently of the UI; see [Supabase's RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

Sources: [post policies](../schema.sql#L235), [profile-only visibility check](../src/screens/UserProfileScreen.tsx#L69).

### 3. Complete and enforce two-factor authentication

**Code-confirmed.** Settings supports authenticator enrollment, but login and `AuthContext` never challenge an enrolled user or check assurance level. Navigation grants app access whenever `user` exists, and the supplied SQL has no MFA enforcement. Enrollment alone therefore does not establish the promised protection. Unenrollment also ignores returned API errors and can announce success after failure.

**Update:** add the second-factor login challenge and server-side assurance checks for opted-in users, handle expired challenges and recovery, and inspect unenrollment errors before showing success. [Supabase explicitly requires both a challenge flow and authorization enforcement](https://supabase.com/docs/guides/auth/auth-mfa).

Sources: [login authentication](../src/lib/AuthContext.tsx#L142), [authenticated navigation](../App.tsx#L163), [MFA controls](../src/screens/SettingsScreen.tsx#L370).

### 4. Stop deleting images before the new state is saved

**Code-confirmed.** Post deletion removes storage objects before deleting the row. Post editing removes old photos before uploading replacements and updating the row. Avatar replacement deletes the old image before uploading the new one, and still requires a later Save Profile action. Failure or navigation away can leave a saved post/profile pointing to deleted media. Failed publication can also leave orphaned uploads.

**Update:** upload replacements first, commit and verify the database change, then clean up unreferenced files. Queue retryable cleanup and remove abandoned uploads. Preserve the old avatar until the profile update succeeds.

Sources: [post deletion](../src/screens/ProfileScreen.tsx#L205), [post edit](../src/screens/ProfileScreen.tsx#L299), [avatar replacement](../src/screens/SettingsScreen.tsx#L246), [publishing uploads](../src/components/CreatePostBox.tsx#L123).

### 5. Allow safe deletion of posts that have reactions

**Verified against checked-in SQL.** `post_reactions.post_id` has a non-cascading foreign key. Deleting a reacted-to post fails with a foreign-key violation. In combination with item 4, its photos may already have been deleted when the error appears. Comments and event RSVPs already use cascading deletion.

**Update:** define and test the intended dependent-record cleanup, normally cascading reactions when the post is deleted. Cover posts with comments, reactions, RSVPs, and images together.

Source: [reaction foreign key](../schema.sql#L48).

### 6. Make database setup reproducible from an empty project

**Verified setup defects.** `post_reactions` is created before the `posts` table it references. A later comment targets nonexistent `profiles.show_email`. The migration directory contains only the events migration, which assumes the base schema and RPCs already exist.

**Update:** establish a complete ordered migration baseline, fix invalid references, and run a clean database reset in CI. Existing event tests create a simplified base schema themselves, so their success does not establish that `schema.sql` can be installed.

Sources: [creation order](../schema.sql#L41), [invalid column reference](../schema.sql#L433), [event test bootstrap](../scripts/test-events.cjs#L43).

### 7. Repair administrator access rules and update trigger

**Verified policy recursion; additional code-confirmed trigger defect.** `admin_users` policies query `admin_users` itself. A normal authenticated SELECT fails with infinite recursion, causing `isAdmin()` to report false. Its update trigger also assigns `updated_at`, which that table does not define.

**Update:** use a carefully restricted, nonrecursive administrator check and align the trigger with the table. Test genuine admins and non-admins under their actual database roles, including grant/revoke operations.

Sources: [admin policies](../schema.sql#L293), [admin update trigger](../schema.sql#L204), [admin lookup](../src/lib/admin.ts#L14).

### 8. Provision profiles and settings for new accounts

**Repository gap; verify deployment.** Signup creates an auth user, but the repository contains no auth-user trigger or application insert that creates `profiles` and `profile_settings`. Settings only UPDATEs them and checks errors, not whether any row changed. A new account without externally configured provisioning can receive a success message for a zero-row save, be absent from search, and have posts omitted by the feed's profile join.

**Update:** include idempotent account provisioning in migrations, backfill missing rows, and verify saved rows. Test a truly new email account and a new OAuth account against the real schema.

Sources: [signup](../src/lib/AuthContext.tsx#L154), [settings updates](../src/screens/SettingsScreen.tsx#L140), [feed profile join](../schema.sql#L1200).

### 9. Remove or isolate authenticated API responses in the service-worker cache

**Configuration risk; verify deployment.** The service worker applies one `pond-api-cache` to Supabase GET requests and can fall back after ten seconds. There is no explicit per-user cache partition or sign-out cleanup. A URL shared by different accounts can retrieve an earlier account's response if response headers do not vary caching by authorization. The auth-user endpoint also falls within the broad URL matcher. Actual exposure depends on deployed response headers and request paths.

**Update:** exclude auth endpoints and private API responses from generic caching, or implement an explicit user-scoped offline store with cleanup on account transitions. Test account A → sign out → account B → offline/slow network on the same browser. Treat private image caching separately too.

Sources: [runtime API caching](../workbox-config.js#L44), [sign-out](../src/lib/AuthContext.tsx#L186).

## Priority 2 — UI, account flows, and reliability

### 10. Fix emoji navigation, layout, and selected-state integration

**Mouse-drag defect verified; selected-state mismatch confirmed in installed code.** In Chrome at both 390px and 1280px widths, horizontal mouse dragging leaves the category page at offset zero; horizontal wheel input moves it by one page. Hidden horizontal scrollbars and no previous/next controls make the interaction difficult to discover. The desktop picker spans the whole viewport. Category icons lack explicit accessible names. Pond also passes emoji glyphs to `selectedEmojis`, while the installed picker checks emoji names, so existing reactions are not highlighted correctly.

**Update:** provide visible, named category controls and previous/next navigation, keyboard access, mouse-friendly scrolling, a bounded desktop width, and a clear Close button. Map selected reactions to the identifier expected by the picker. Verify touch separately on actual mobile devices; the mouse reproduction is not evidence that native swiping fails.

Sources: [picker integration](../src/components/PostReactions.tsx#L92), [selected values](../src/components/PostReactions.tsx#L100). Installed dependency evidence: `rn-emoji-keyboard/src/components/EmojiCategory.tsx` checks `selectedEmojis.includes(props.item.name)`.

### 11. Load actual users when reaction details open

**Verified in browser.** Batched reaction summaries always set `users: []`. The details modal relies on that array, skips loading when empty, and derives its count from its length. A visible reaction count of two therefore opens a “0 reactions” dialog.

**Update:** fetch reactors by post ID and emoji when the dialog opens, preserve the known summary count while loading, and support paging/errors. Provide an explicit keyboard-accessible details action instead of relying only on long press.

Sources: [empty user arrays](../src/lib/reactions.ts#L104), [modal loading guard](../src/components/ReactionUsersModal.tsx#L47), [dialog count](../src/components/ReactionUsersModal.tsx#L62).

### 12. Preserve access to older comments after submitting a new one

**Verified in browser.** With six comments and a three-comment preview, submitting another appends to the preview and sets `showAllComments=true` without fetching the missing comments. The “View all 7 comments” button disappears, four comments are shown, and no full-thread request occurs. Users must collapse and expand again to reach the missing comments.

**Update:** load the full thread before marking it fully expanded, or retain a “Load older comments” control until all pages are loaded. Keep loading completeness separate from expansion state.

Source: [comment submission and expansion](../src/components/CommentSection.tsx#L66).

### 13. Show actionable failures for comments, reactions, and friendship reads

**Code-confirmed.** Failed comment reads return an empty array; the UI then marks that empty result as completely loaded. Failed submissions/deletions only log an error. Batched reaction/comment failures are turned into empty maps. A failed friendship check becomes “none,” offering Add Friend even though the relationship is unknown.

**Update:** distinguish empty, loading, and failed states; preserve previously loaded data; show Retry; keep unsent text; and reconcile optimistic reactions after failures. Do not present an authorization/network failure as zero activity or no friendship.

Sources: [comment reads](../src/lib/comments.ts#L26), [comment writes](../src/lib/comments.ts#L85), [batch reactions](../src/lib/reactions.ts#L90), [friendship fallback](../src/lib/friendships.ts#L76).

### 14. Restore password recovery

**Code-confirmed missing flow.** The active login screen has no Forgot Password action, auth context exposes no reset method, navigation has no recovery screen, and auth events do not handle `PASSWORD_RECOVERY` separately. Users who forget their passwords have no in-app recovery route.

**Update:** implement reset requests, recovery-link handling, password update, expired-link errors, and confirmation feedback for web and native.

Sources: [login](../src/screens/LoginScreen.tsx#L9), [auth interface](../src/lib/AuthContext.tsx#L7), [auth event handling](../src/lib/AuthContext.tsx#L105).

### 15. Make email settings truthful and functional

**Code-confirmed.** Email is editable, but Save Profile never submits it to authentication. The UI nevertheless reports success. The “Display your email address on your profile” preference is only used on the owner's profile; other-user profiles never retrieve or display the email.

**Update:** implement a verified email-change flow or make the field read-only. Define whether email sharing is supported; either implement explicit privacy-aware retrieval or remove the misleading toggle. Never make auth-user records broadly readable to support it.

Sources: [editable email](../src/screens/SettingsScreen.tsx#L573), [save handler](../src/screens/SettingsScreen.tsx#L140), [owner email display](../src/screens/ProfileScreen.tsx#L444).

### 16. Replace the account-deletion placeholder

**Code-confirmed.** The UI promises permanent deletion but only displays “Account deletion coming soon!” after confirmation. It calls browser-global `confirm()` directly, which is also unsuitable on native.

**Update:** implement authenticated backend deletion with session handling and complete database/storage cleanup, use the shared platform-safe confirmation helper, and report completion only after success. Until then, describe the available manual deletion process accurately.

Source: [deletion handler](../src/screens/SettingsScreen.tsx#L345).

### 17. Finish native Google sign-in

**Code-confirmed integration gap; native device verification needed.** `signInWithOAuth` is called and its returned URL is discarded. The installed Supabase client automatically redirects only in a browser. There is no native browser-auth session, no callback/session exchange handler, and no `pond` URL scheme in Expo configuration. The login spinner is only cleared on thrown errors, so a successful URL-generation call on native can leave the form busy without opening Google.

**Update:** launch the native auth browser flow, configure the scheme/redirects, process its callback into a session, and handle cancellation with a resettable loading state.

Sources: [provider sign-in](../src/lib/AuthContext.tsx#L168), [Google busy state](../src/screens/LoginScreen.tsx#L81), [Expo configuration](../app.json#L2).

### 18. Connect invite links to signup and referral completion

**Code-confirmed missing integration.** Generated links use `/invite/CODE`, but startup only recognizes `/login` and navigation has no linking configuration. No active signup code invokes invite validation or referral recording. The repository also does not populate `signup_completed_at`, despite referral lists and rankings filtering for it.

**Update:** parse and preserve invite codes through signup, email verification, and OAuth; record the referral once after authentication; and mark completion reliably. Configure navigation URLs so refresh/back/deep links retain their intended destination.

Sources: [invite URL](../src/lib/invites.ts#L294), [startup path handling](../App.tsx#L48), [navigation container](../App.tsx#L158), [completion filter](../schema.sql#L1130).

### 19. Preserve the session when clearing cache

**Code-confirmed.** The confirmation promises “You will remain logged in,” then clears all localStorage, including the Supabase session persisted through AsyncStorage on web. It also resets appearance and reading progress, while IndexedDB drafts are left intact despite the broad “Storage” label. On native the web storage branches do nothing.

**Update:** clear only disposable Pond caches, explicitly separate draft/settings/session resets, and make labels match platform behavior. Verify both the session and saved writing survive the ordinary cache action.

Sources: [clear-cache action](../src/screens/SettingsScreen.tsx#L310), [session storage](../src/lib/supabase.ts#L8).

### 20. Correct profile statistics and privacy preferences

**Code-confirmed against supplied policies.** Other-user friend counts query the friendships table directly, whose RLS only exposes relationships involving the viewer. Counts therefore typically show zero or one rather than that person's real total. The screen always displays the count without checking `hide_friend_count`. It also requests another user's posting history despite owner-only history visibility, yielding no activity chart for friends.

**Update:** use a privacy-aware aggregate endpoint, respect the hide-count preference, and deliberately define activity-history sharing. Do not turn denied access into a misleading statistic.

Sources: [friend-count query](../src/screens/UserProfileScreen.tsx#L53), [unconditional display](../src/screens/UserProfileScreen.tsx#L425), [history policy](../schema.sql#L486), [count RPC](../schema.sql#L821).

### 21. Repair and complete data export

**Code-confirmed.** Native export imports the current `expo-file-system` entry point but calls legacy members through `any`; the installed package's legacy method stub throws, and old constants are not exported there. Export also suppresses individual query errors, can announce success with missing data, has no pagination, and omits comments, event RSVPs, referrals, and other user-owned records.

**Update:** use the supported filesystem API (the calendar exporter already uses `/legacy`), define the complete export scope, paginate every collection, and fail visibly or clearly label partial results. Add a native-device export check and a fixture exceeding the API row cap.

Sources: [export implementation](../src/lib/dataExport.ts#L1), [native file write](../src/lib/dataExport.ts#L153), [working calendar filesystem import](../src/lib/saveEventCalendar.ts#L1).

### 22. Align storage access and native uploads with the intended privacy model

**Code-confirmed configuration mismatch; verify deployed buckets and native behavior.** The schema documents both media buckets as private, but upload helpers return public URLs. Those URLs do not make private-bucket objects viewable. Making buckets public instead would expose shared URLs outside the friend-access model. Native uploads also use Blob bodies, which Supabase documents as unreliable in React Native.

**Update:** choose and document the access model, use signed/authenticated delivery for private media, and use the supported ArrayBuffer upload path on native. Verify with real private buckets and devices. See [Supabase asset delivery](https://supabase.com/docs/guides/storage/serving/downloads) and [upload API guidance](https://supabase.com/docs/reference/javascript/storage-from-upload).

Sources: [bucket settings](../schema.sql#L343), [post upload/public URL](../src/lib/storage.ts#L72), [avatar upload/public URL](../src/lib/storage.ts#L176).

### 23. Enforce product limits and interaction uniqueness server-side

**Code-confirmed; duplicate reactions verified in PostgreSQL.** Five posts per day is a client count-then-insert check, which races across tabs and is bypassable directly. The active friendship helper/acceptance paths do not enforce the 100-friend limit. Reaction rows have no unique `(post_id, user_id, emoji)` constraint; repeated requests can inflate counts. Friendship pairs also lack uniqueness, causing `maybeSingle()` to fail when duplicates exist.

**Update:** enforce posting/friend limits atomically in the database, define the daily timezone and whether deleted posts consume quota, and add appropriate uniqueness constraints. Serialize/reconcile rapid reaction changes in the client. Test parallel requests.

Sources: [daily count check](../src/components/CreatePostBox.tsx#L117), [friendship helpers](../src/lib/friendships.ts#L85), [reaction schema](../schema.sql#L41).

### 24. Add stable pagination and bounded rendering

**Code-confirmed.** Feed pagination uses offsets ordered only by timestamp. Deleting a previously loaded row shifts later offsets and can skip an unseen post; equal timestamps have no stable tie-breaker. Profiles, notifications, search results, full comments, and exports request entire collections without pagination, so results can be silently truncated by the API cap. Feed/profile rendering also retains all loaded post cards in ScrollViews.

**Update:** use a `(created_at, id)` cursor with deterministic ordering, explicit page/error states for all collections, and virtualized lists where long histories are supported. Batch event details/RSVP summaries as event volume grows; each event currently adds its own requests.

Sources: [feed ordering/offset](../schema.sql#L1201), [profile query](../src/screens/ProfileScreen.tsx#L66), [notification query](../src/lib/notifications.ts#L6), [feed rendering](../src/screens/FeedScreen.tsx#L364), [event reads](../src/components/EventCard.tsx#L26).

### 25. Prevent stale search results from winning races

**Code-confirmed.** Debouncing prevents some calls but does not cancel or identify requests already in flight. A slow response for an earlier name can overwrite results for the current query, or reopen a dropdown after submission. The dropdown also lacks keyboard option navigation and clear dismissal handling.

**Update:** discard responses that do not belong to the latest query, cancel obsolete requests where possible, and implement accessible combobox behavior with arrows, Enter, Escape, and outside-click dismissal.

Source: [header search](../src/components/FeedHeader.tsx#L48).

### 26. Protect unsaved settings from late loads and premature saves

**Code-confirmed.** Settings inputs and Save Profile are available while the initial profile/settings reads are pending. A user can start typing before a late response overwrites their edits, or save defaults after a failed read. The default `showEmail=true` also differs from the schema's false default.

**Update:** show an explicit loading/error state, gate saves until initial values are known, avoid overwriting dirty fields, and warn when navigating away from unsaved changes. Do not substitute default preferences for a failed load.

Sources: [settings defaults](../src/screens/SettingsScreen.tsx#L30), [asynchronous load](../src/screens/SettingsScreen.tsx#L85), [save handler](../src/screens/SettingsScreen.tsx#L140).

### 27. Recover from font-loading errors instead of showing a blank app

**Code-confirmed failure path.** `useFonts` exposes only its success value to the component, and the app returns null until every font loads. A failed font resource leaves the entire app blank with no explanation, fallback typography, or retry.

**Update:** handle the font error result, render a usable fallback, and distinguish initial loading from authentication failures. Test by failing a font request.

Sources: [font loading](../App.tsx#L53), [blank return](../App.tsx#L111).

### 28. Verify the promised 30-day deletion policy and track it in the repository

**Verify deployment; implementation absent from this checkout.** Privacy and terms screens repeatedly promise automatic deletion after 30 days. No retention job or implementation appears in the schema, migrations, or application. An externally configured scheduled job may exist, but that cannot be established here. Reaction foreign keys and storage cleanup also need consideration for any such job.

**Update:** inspect the deployed schedule and backup behavior, add the retention setup and monitoring to version control, and test removal of database rows and stored media. Reconcile public wording with verified behavior, particularly for events scheduled more than 30 days ahead.

Sources: [retention promise](../src/screens/PrivacyPolicyScreen.tsx#L72), [terms promise](../src/screens/TermsOfUseScreen.tsx#L45).

## Suggested delivery order

1. Reconcile the deployed database with version control; close friendship/privacy/MFA gaps and test authorization using real roles.
2. Repair post/media deletion, new-account provisioning, and administrator access. Remove risky authenticated caching unless its isolation is proven.
3. Fix the emoji picker, reaction details, comment expansion, and visible failure states. These are good candidates for focused regression tests.
4. Finish account recovery, email, deletion, invitations, native sign-in, and exports; make each visible control deliver what its label promises.
5. Stabilize pagination, limits, settings loading, and startup recovery. Verify retention and media access in deployment.

## Tests to add after fixes

- Run the real base migrations plus event migrations from an empty database; do not substitute more permissive or differently constrained test tables.
- Exercise non-friend/accepted-friend/former-friend access, requester self-acceptance, forged endpoints, MFA assurance, and reacted-post deletion.
- Test emoji navigation by mouse, keyboard, trackpad, and touch; verify selected reaction highlighting and named controls.
- Test reaction users and long comment threads with realistic nonempty fixtures; include failed loads and writes.
- Test entirely new accounts, verified email changes, recovery links, invite attribution, account deletion, and account switching offline.
- Test failed media replacement, interrupted uploads, native OAuth/upload/export, concurrent post limits, and datasets larger than one API page.

The existing writing/draft and event tests cover useful behavior, including persistence, formatting, concurrency protection, failure/retry paths, event validation, and RSVP access. Extend that approach to the untested account and social flows rather than treating the currently passing suite as whole-application coverage.
