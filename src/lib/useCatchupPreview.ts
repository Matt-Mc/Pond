import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import { comparePostTimes, parseCatchupResume, type CatchupCursor, type CatchupPageRequest, type CatchupResume } from './catchup';
import { getPostCommentsBatch } from './comments';
import { getCatchupPreviewPage } from './feed';
import { getPostReactionSummaries } from './reactions';

type Reading = {
  after: string | null;
  through: string | null;
  posts: PostWithProfile[];
  next: CatchupCursor | null;
  anchorLost: boolean;
  offeredIds: string[];
};

export function useCatchupPreview(
  accountId: string,
  checkpoint: string | null,
  markCheckpoint: (through: string, offeredIds: string[]) => Promise<boolean>,
) {
  const key = `pond.catchup-preview.v1:${accountId}`;
  const [resume, setResume] = useState<CatchupResume | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [mode, setMode] = useState<'closed' | 'reading' | 'paused'>('closed');
  const [reading, setReading] = useState<Reading | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<CatchupPageRequest | null>(null);
  const [markProblem, setMarkProblem] = useState<'review' | 'failed' | null>(null);
  const [reactions, setReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [comments, setComments] = useState<Record<string, PostCommentPreview>>({});
  const active = useRef(false);
  const pending = useRef<symbol | null>(null);
  const storageWrites = useRef(Promise.resolve());

  useEffect(() => {
    active.current = true;
    void AsyncStorage.getItem(key).then(value => {
      if (active.current) setResume(parseCatchupResume(value));
    }).catch(() => {
      if (active.current) setStorageError(true);
    }).finally(() => {
      if (active.current) setStorageReady(true);
    });
    return () => { active.current = false; };
  }, [key]);

  const saved = resume && (!checkpoint || comparePostTimes(checkpoint, resume.through) < 0)
    ? resume : null;

  function begin() {
    if (!active.current || pending.current) return null;
    const operation = Symbol();
    pending.current = operation;
    setLoading(true);
    return operation;
  }

  function isCurrent(operation: symbol) {
    return active.current && pending.current === operation;
  }

  function finish(operation: symbol) {
    if (!isCurrent(operation)) return;
    pending.current = null;
    setLoading(false);
  }

  function savePlace(place: CatchupResume | null, operation: symbol) {
    const write = storageWrites.current.then(async () => {
      if (!isCurrent(operation)) return;
      setResume(place);
      try {
        if (place) await AsyncStorage.setItem(key, JSON.stringify(place));
        else await AsyncStorage.removeItem(key);
        if (isCurrent(operation)) setStorageError(false);
      } catch {
        if (isCurrent(operation)) setStorageError(true);
      }
    });
    storageWrites.current = write;
    return write;
  }

  async function load(request: CatchupPageRequest) {
    const operation = begin();
    if (!operation) return;
    setMode('reading');
    setFailed(null);
    setMarkProblem(null);
    try {
      const append = request.kind === 'next';
      const page = await getCatchupPreviewPage(accountId, request);
      if (!isCurrent(operation)) return;
      const ids = page.posts.map(post => post.id);
      const [newReactions, newComments] = ids.length ? await Promise.all([
        getPostReactionSummaries(ids), getPostCommentsBatch(ids),
      ]) : [{}, {}];
      if (!isCurrent(operation)) return;

      const priorIds = request.kind === 'resume' ? saved?.offeredIds : append ? reading?.offeredIds : undefined;
      const offeredIds = [...new Set([...(priorIds ?? []), ...ids])];
      const first = page.posts[0];
      setReading(previous => ({
        after: request.after,
        through: page.through,
        posts: append && previous ? [...previous.posts, ...page.posts] : page.posts,
        next: page.next,
        anchorLost: request.kind === 'resume' && first?.id !== request.cursor.id,
        offeredIds,
      }));
      setReactions(previous => append ? { ...previous, ...newReactions } : newReactions);
      setComments(previous => append ? { ...previous, ...newComments } : newComments);

      // Resume at the start of the latest batch so leaving mid-batch cannot skip it.
      if (first && page.through) {
        await savePlace({ after: request.after, through: page.through, anchor: { at: first.created_at, id: first.id }, offeredIds }, operation);
      } else if (request.kind === 'start') {
        await savePlace(null, operation);
      }
    } catch {
      if (isCurrent(operation)) setFailed(request);
    } finally {
      finish(operation);
    }
  }

  function start() {
    void load({ kind: 'start', after: checkpoint });
  }

  function resumeReading() {
    if (!saved) return;
    const after = checkpoint && (!saved.after || comparePostTimes(checkpoint, saved.after) > 0)
      ? checkpoint : saved.after;
    void load({ kind: 'resume', after, through: saved.through, cursor: saved.anchor });
  }

  function next() {
    if (reading?.next && reading.through) {
      void load({ kind: 'next', after: reading.after, through: reading.through, cursor: reading.next });
    }
  }

  async function pause() {
    if (pending.current) return;
    const last = reading?.posts[reading.posts.length - 1];
    if (!reading?.through || !last) {
      close();
      return;
    }
    const operation = begin();
    if (!operation) return;
    await savePlace({
      after: reading.after,
      through: reading.through,
      anchor: { at: last.created_at, id: last.id },
      offeredIds: reading.offeredIds,
    }, operation);
    if (!isCurrent(operation)) return;
    setMode('paused');
    finish(operation);
  }

  async function mark() {
    if (mode !== 'reading' || !reading?.through || reading.next || failed || markProblem === 'review') return;
    const operation = begin();
    if (!operation) return;
    setMarkProblem(null);
    try {
      const marked = await markCheckpoint(reading.through, reading.offeredIds);
      if (!isCurrent(operation)) return;
      if (marked) close();
      else setMarkProblem('review');
    } catch {
      if (isCurrent(operation)) setMarkProblem('failed');
    } finally {
      finish(operation);
    }
  }

  function review() {
    if (reading?.through) void load({ kind: 'review', after: reading.after, through: reading.through });
  }

  function close() {
    pending.current = null;
    setLoading(false);
    setMode('closed');
    setReading(null);
    setFailed(null);
    setMarkProblem(null);
  }

  return {
    open: mode !== 'closed', paused: mode === 'paused', loading, failed: Boolean(failed),
    reading, reactions, setReactions, comments,
    storageReady, storageError, canResume: Boolean(saved), start, resumeReading, next, pause, close, mark, markProblem, review,
    retry: () => { if (failed) void load(failed); },
  };
}
