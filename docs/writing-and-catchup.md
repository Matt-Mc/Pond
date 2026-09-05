# Writing, getting started, and catching up

## User experience

- An untouched composer starts as a compact writing prompt. Opening it or using the welcome checklist expands and focuses the editor. Existing draft content reopens expanded; an empty editor can be closed again.

- The welcome checklist links to profile settings, invitations, and the writing space. It checks real profile, friendship, and post progress when returning to the feed. Completed checklists disappear; dismissal persists per account on this device.
- The web composer has a rich text surface with bold, italic, lists, quotes, links, headings, undo/redo, and a preview using the same renderer as published posts. Markdown remains the stored post format. Native uses a text editor with an integrated formatting toolbar and preview.
- Drafts autosave text and photos. “Save for later” keeps the current draft and opens a fresh one. The draft shelf supports opening and deleting drafts. Successful publishing removes only the published draft; failed publishing preserves it.
- The five-post daily limit leaves writing and saving drafts available. The count refreshes when returning to the feed and at the next local midnight.
- “New for you” shows posts newer than the last explicit “Mark caught up” checkpoint. Opening or refreshing the feed never marks posts read. The checkpoint is the newest fetched post timestamp, so later arrivals remain new. “All posts” retains access to older history.

## Persistence and limits

Drafts, welcome dismissal, and catch-up progress are **account-scoped and device-local**. They do not sync between devices. Clearing browser/app data removes them. No database migration is required.

On the web, drafts use IndexedDB. Photo bytes are saved with drafts instead of temporary picker URLs. Native uses AsyncStorage. Storage failures display a retry action and preserve live writing; browser navigation warns while writing is unsaved. Competing tab writes are checked atomically in IndexedDB and rejected rather than overwriting newer stored drafts. When a conflict occurs, copy unsaved writing before reopening the latest draft.

Catch-up progress advances only when explicitly marked. Partial scrolling does not record per-post read receipts or a scroll position. The welcome flow is a non-blocking checklist, not an account-creation wizard or automatic friend acceptance.

## Validation

- `npm run typecheck`
- `npm run test:writing` covers draft retention, corrupt-storage protection, empty drafts, checkpoint boundaries, and arrivals after a snapshot.
- `npm run test:appearance` checks existing theme contrast and motion preferences.
- `npm run qa:writing` exercises the local browser with intercepted Supabase responses: rich formatting, preview fidelity, draft/photo reloads, failed and successful publication, account isolation, onboarding, catch-up pagination, daily limits, responsive/night layouts, storage failure recovery, and concurrent tabs.

For local browser QA, run Expo with `EXPO_PUBLIC_SUPABASE_URL=https://pond-preview.supabase.co` and `EXPO_PUBLIC_SUPABASE_ANON_KEY=local-preview-public-placeholder`, then use `POND_PREVIEW_URL` to select its localhost address. `POND_CHROME` can override the Chrome executable path. These are test fixtures, not production credentials. Browser screenshots are generated under `.expo/qa-writing`.

The web export was checked using the same placeholder configuration. Browser API tests use fixtures; live publication and native-device interaction were not exercised.
