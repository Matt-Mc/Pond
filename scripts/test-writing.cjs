const fs = require('node:fs');
const ts = require('typescript');
const { test } = require('node:test');
const assert = require('node:assert/strict');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { emptyDraftBook, updateActiveDraft, startDraft, removeDraft, parseDraftBook } = require('../src/lib/drafts.ts');
const { catchupPosts, reachedCheckpoint, parseCheckpoint } = require('../src/lib/catchup.ts');

test('setting aside writing retains text, formatting and photo bytes after serialization', () => {
  let book = emptyDraftBook();
  const firstId = book.activeId;
  book = updateActiveDraft(book, { content: '**A thought**\n\n- One\n- Two', imageUris: ['data:image/jpeg;base64,aGVsbG8='] });
  book = startDraft(book);
  book = updateActiveDraft(book, { content: 'Another day' });
  const restored = parseDraftBook(JSON.stringify(book));
  assert.equal(restored.drafts.find(d => d.id === firstId).content, '**A thought**\n\n- One\n- Two');
  assert.equal(restored.drafts.find(d => d.id === firstId).imageUris.length, 1);
  assert.equal(restored.drafts.length, 2);
  const published = removeDraft(restored, restored.activeId);
  assert.equal(published.drafts.find(d => d.id === firstId).content, '**A thought**\n\n- One\n- Two');
  assert.equal(published.drafts.find(d => d.id === published.activeId).content, '');
});
test('an unreadable draft book fails closed rather than erasing recoverable writing', () => {
  for (const raw of ['{', 'null', '{"activeId":"lost","drafts":[]}']) assert.throws(() => parseDraftBook(raw));
  assert.equal(parseDraftBook(null).drafts.length, 1);
});
test('the selected audience stays with its draft and fresh writing starts with all friends', () => {
  const audience = { pondId: 'wow', recipientIds: ['friend'] };
  const book = updateActiveDraft(emptyDraftBook(), { content: 'Raid night', audience });
  const restored = parseDraftBook(JSON.stringify(startDraft(book)));
  assert.deepEqual(restored.drafts.find(d => d.id === book.activeId).audience, audience);
  assert.equal(restored.drafts.find(d => d.id === restored.activeId).audience, undefined);
  assert.throws(() => parseDraftBook(JSON.stringify(updateActiveDraft(book, { audience: {} }))));
});
test('empty writing spaces do not accumulate in the draft shelf', () => {
  let book = emptyDraftBook();
  for (let i = 0; i < 20; i++) book = startDraft(book);
  assert.equal(book.drafts.length, 1);
});
test('catch-up stops at the saved boundary while preserving older moments', () => {
  const posts = ['2026-09-05T12:00:00Z', '2026-09-04T12:00:00Z', '2026-09-03T12:00:00Z'].map((created_at, id) => ({ id, created_at }));
  assert.deepEqual(catchupPosts(posts, '2026-09-04T12:00:00Z').map(p => p.id), [0]);
  assert.equal(reachedCheckpoint(posts, '2026-09-04T12:00:00Z', true), true);
  assert.equal(reachedCheckpoint(posts.slice(0, 1), '2026-09-04T12:00:00Z', true), false);
  assert.equal(reachedCheckpoint(posts, null, true), false);
  assert.equal(reachedCheckpoint(posts, null, false), true);
  assert.equal(catchupPosts(posts, null).length, 3);
});
test('posts arriving after the fetched snapshot remain new when that snapshot is marked read', () => {
  const checkpoint = '2026-09-05T12:00:00Z';
  const arriving = { id: 'new', created_at: '2026-09-05T12:00:01Z' };
  assert.deepEqual(catchupPosts([arriving, { id: 'read', created_at: checkpoint }], checkpoint), [arriving]);
  assert.throws(() => parseCheckpoint('invalid'));
});
