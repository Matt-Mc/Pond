# Pond audit fixes — first batch, October 11, 2026

This batch addresses authorization, the reported emoji navigation issue, social interactions, and destructive ordering in photo operations. It does not close every item in the original audit.

## Deployment status

- **Applied to the live Pond database** (`qlknhfwqjmcaanxeldyz`): migration `20261011185903_social_access_hardening`. The local filename matches the version recorded by Supabase's migration service; the file was initially generated with the installed Supabase CLI.
- **Implemented locally, not deployed to the hosted app:** frontend fixes and service-worker changes. The export used synthetic preview credentials for validation; build with the real deployment environment when releasing.
- Existing production rows, relationships, and files were not deleted. Authorization checks used read-only queries in production and isolated synthetic records in PostgreSQL tests.
- The database also hosts unrelated pool/contest tables. This migration deliberately targets Pond posts, friendships, batch readers, and the post-images upload policy.
- The older baseline and events migration history still differ from production. Reconcile that history before pushing the entire migration directory; this batch applied only the inspected hardening migration.

## Changes

| Audit item | Completed in this batch | Remaining scope |
|---|---|---|
| 1 — Friendship authorization | New requests must be pending and belong to their requester. Only the recipient can accept a pending request. IDs/requester are immutable. New requests are normalized to the database's UUID order, including requests from older clients. The app verifies that accept/delete actually affected a row. | Atomic friend limits; other error-state improvements. |
| 2 — Post privacy | Direct post reads require ownership or an accepted friendship. Existing child-record restrictions now protect ordinary comments and reactions too. Feed, comment-batch, and reaction-batch functions run with the caller's permissions. | Public media URLs, MFA enforcement, privacy-aware profile aggregates. |
| 4 — Photo safety | Post deletion and editing confirm the database write before removing old images. Avatar removal/replacement retains the saved file until Save Changes succeeds. Cleanup failure is distinguished from a failed database write. Post saves are guarded against repeat clicks. | Durable cleanup/retry jobs, abandoned uploads, interrupted uploads, and cross-device concurrent edits. The post edit view still lacks its image-editing controls. |
| 9 — Authenticated caching | Supabase requests, including uploaded media, use NetworkOnly before image rules. Images are otherwise cached only on the app's own origin. Service-worker activation removes legacy API and image caches. | Verify the released worker activates on existing installations; private storage delivery remains separate. |
| 10 — Emoji picker | Web picker has named category buttons, visible previous/next controls, arrow-key navigation, search, recent emoji, skin tones, Close/Escape, selected-state highlighting, and bounded width. Native picker maps selected glyphs to the names expected by its library. | Physical iOS/Android touch and assistive-technology checks. |
| 11 — Reaction details | Fetch people by post/emoji when opening; show the known count, paged results, errors/retry, and discard obsolete responses. Added an explicit People action alongside long press. | Reaction write serialization and broader error feedback. |
| 12/13 — Comments | Posting into a preview keeps View all available. Full loads have deterministic ordering and paging. Failed reads preserve the preview; failed writes preserve text and show errors. Deletes verify an affected row. | Cursor-based paging under concurrent changes; failures elsewhere in the app. |
| 19 — Clear cache | Removes only Pond browser caches. Login, settings, reading progress, drafts, and unrelated caches remain. The browser-only action is hidden on native. | Separate explicit draft/account reset controls if desired. |
| 26 — Settings initialization | Loading/error/retry gate prevents editing unknown values. Failed reads no longer silently expose defaults. Email visibility defaults to false. Profile/settings saves verify affected rows. | Unsaved-navigation warning; atomic profile/settings update; complete email-change flow. |
| 27 — Font failure | App can render when font loading reports an error instead of waiting forever for success. | Native-device font-failure check. |
| 3 — MFA (partial only) | Disabling 2FA checks Supabase's returned errors instead of announcing success after a failed unenrollment. | The login challenge and server-side assurance enforcement remain high priority. |

## Corrections after inspecting the live backend

The initial audit explicitly assessed checked-in SQL, which differs materially from production:

- Production already has cascading reaction deletion and a unique `(post_id, user_id, emoji)` constraint. The reacted-post deletion blocker and duplicate reaction finding apply to the old repository SQL, not the current live constraints.
- Production already enforces distinct, ordered, unique friendship pairs. The client did not sort IDs, so requests failed depending on UUID order. Both the client and a compatibility trigger now handle ordering.
- Live UPDATE authorization was already recipient-only, but accepted INSERTs and mutable friendship identity remained gaps; the new migration closes them.
- Live administrator SELECT policies are nonrecursive and the invalid administrator update trigger is absent. The old base SQL still needs correction. The live administrator table's broader read access needs a separate privacy pass.
- An auth-user profile trigger and profile-settings creation function exist live. Capture and verify the complete provisioning lifecycle in a reproducible baseline before treating item 8 as closed.
- Both media buckets are public. We did not make them private because existing clients use public URLs; signed/authenticated delivery needs a coordinated release. New post-image uploads now require the caller's own folder.
- Four retention cron schedules exist. Their presence alone does not prove successful cleanup or correct event retention. Inspect deployed edge functions, execution history, and duplicate schedules before changing retention promises.
- The security advisor still reports pre-existing issues: mutable search paths and broad execution grants on older functions, disabled leaked-password protection, and an unrelated pool table without RLS. These are not a clean security bill; review their intended behavior before altering this shared project. No warning names the new trigger function.

## Verification

- TypeScript check and all 19 unit/database tests (existing appearance, writing, feed, events, plus new social access and cache checks).
- New isolated PostgreSQL regression test uses a snapshot of the inspected live policies and batch functions. It reproduces public ordinary-post access before the migration, then verifies author/friend/stranger/signed-out reads, forged accepted requests, self-acceptance, identity tampering, reversed IDs, unfriending, child visibility, owned-folder uploads, and cascading deletion.
- Live verification: signed-out post reads return zero; an unrelated authenticated identity sees zero posts, comments, or reactions; all three batch readers are SECURITY INVOKER. A real author still sees their own post and a nonempty feed.
- Browser regression tests: emoji navigation/keyboard/selection on desktop and narrow screens; reaction read failure/retry; comment write failure preservation and full-thread read failure/retry; photo-delete failure ordering; avatar save failure ordering; settings load failure/retry; cache clearing preserves storage/session.
- Existing writing, writing-detail, and event browser suites pass with synthetic backend responses.
- Production web export and Workbox generation succeed. The final built app passes the new social and account-safety browser suites, PWA installability, worker activation, offline reload, and the offline page check. Generated cleanup script is present. Tooling emits pre-existing stale browser-data notices and a nonfatal Workbox update-check permission warning.

Repeat the new checks with `npm run test:social` and `npm run qa:social`. Browser tests require the synthetic local preview described in `scripts/qa-writing.cjs`; they never use live user data. Screenshots are in the ignored `.expo/qa-social` directory.

## Next batch

1. Add and test the MFA sign-in challenge and matching server assurance rules with a coordinated frontend rollout.
2. Reconcile the base schema/migration history with production, including provisioning and dependent-record constraints; run an empty-database setup test.
3. Complete recovery, email-change, account deletion, invite attribution, and native sign-in/export flows.
4. Introduce private media delivery and durable orphan cleanup; verify retention jobs, especially future events.
5. Finish server-enforced quotas, stable feed cursors, privacy-aware profile statistics, search request cancellation, and the remaining error states.
