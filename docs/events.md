# Lightweight events

Choose **+ Event** in the post composer. Add a name, date, time, duration, and optional location; the rich note and photos are optional. Events count toward the same five daily moments as regular posts. Incomplete event details save with device-local drafts.

Events appear in the existing feed, profile, and post views. Accepted friends can choose Going, Maybe, or Can’t make it. Selecting the current response again removes it. The host is included automatically in the going count. Responses close when the event starts. Hosts can edit upcoming events and cancel events until they end; deleting the post also deletes its responses.

Times use the timezone saved when the event draft was created, including when reopened while travelling. Calendar exports contain UTC start/end times, an escaped title and location, and a stable event identifier. They are downloaded as `.ics` on the web or shared through the native share sheet. Calendar copies are snapshots: later edits and cancellations do not update them automatically. Pond does not send event reminders or invitations.

## Database

`supabase/migrations/20260905142439_lightweight_events.sql` adds nullable event fields to posts and the `event_rsvps` table. Existing ordinary-post access stays unchanged. A restrictive policy limits event access to the host and accepted friends; comments and reactions follow the parent post's visibility. The existing comment/reaction summary functions run with caller permissions so they respect those policies. RSVP policies enforce the current user, an accessible future event, and one response per person. Event fields publish in the same insert as the post. An event cannot later be converted into an ordinary post.

The feed retains its existing RPC contract and hydrates event fields with one batched query. Event cards refresh details and responses on screen focus and after a response; they do not subscribe to live RSVP changes.

## Verification

- `npm run test:events`: timezone/DST validation, draft persistence, calendar escaping/folding, and an isolated PostgreSQL-compatible database test for constraints, RLS, RSVP changes, cancellation, and cascading deletion.
- `npm run qa:events`: local browser fixtures for creation, reload, validation, host controls, failed requests, RSVP changes, calendar downloads, and mobile layout. Uses the local Expo preview at port 8082 by default.
- `npm run typecheck`, existing writing/appearance checks, and a web export.

The event feature requires the database migration. Ordinary posts continue to load before it is installed: feed hydration falls back only for missing event-column errors, while other failures remain visible. Native sharing is implemented but requires device verification; browser tests use fixtures and never publish sample posts to the live service.

Deployment status (September 5, 2026): migration prepared and tested locally, but not applied. Automatic approval review requires explicit approval for the production access-rule and function-permission changes.
