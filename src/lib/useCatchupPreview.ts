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
};

export function useCatchupPreview(accountId: string, checkpoint: string | null) {
  const key = `pond.catchup-preview.v1:${accountId}`;
  const [resume, setResume] = useState<CatchupResume | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [mode, setMode] = useState<'closed' | 'reading' | 'paused'>('closed');
  const [reading, setReading] = useState<Reading | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<CatchupPageRequest | null>(null);
  const [reactions, setReactions] = useState<Record<string, ReactionGroup[]>>({});
  const [comments, setComments] = useState<Record<string, PostCommentPreview>>({});
  const active = useRef(false);
  const busy = useRef(false);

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

  async function savePlace(place: CatchupResume | null) {
    setResume(place);
    try {
      if (place) await AsyncStorage.setItem(key, JSON.stringify(place));
      else await AsyncStorage.removeItem(key);
      if (active.current) setStorageError(false);
    } catch {
      if (active.current) setStorageError(true);
    }
  }

  async function load(request: CatchupPageRequest) {
    if (busy.current) return;
    busy.current = true;
    setMode('reading');
    setLoading(true);
    setFailed(null);
    try {
      const append = request.kind === 'next';
      const page = await getCatchupPreviewPage(accountId, request);
      if (!active.current) return;
      const ids = page.posts.map(post => post.id);
      const [newReactions, newComments] = ids.length ? await Promise.all([
        getPostReactionSummaries(ids), getPostCommentsBatch(ids),
      ]) : [{}, {}];
      if (!active.current) return;

      const first = page.posts[0];
      setReading(previous => ({
        after: request.after,
        through: page.through,
        posts: append && previous ? [...previous.posts, ...page.posts] : page.posts,
        next: page.next,
        anchorLost: request.kind === 'resume' && first?.id !== request.cursor.id,
      }));
      setReactions(previous => append ? { ...previous, ...newReactions } : newReactions);
      setComments(previous => append ? { ...previous, ...newComments } : newComments);

      // Resume at the start of the latest batch so leaving mid-batch cannot skip it.
      if (first && page.through) {
        await savePlace({ after: request.after, through: page.through, anchor: { at: first.created_at, id: first.id } });
      } else if (request.kind === 'start') {
        await savePlace(null);
      }
    } catch {
      if (active.current) setFailed(request);
    } finally {
      busy.current = false;
      if (active.current) setLoading(false);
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
    if (busy.current) return;
    const last = reading?.posts[reading.posts.length - 1];
    if (!reading?.through || !last) {
      close();
      return;
    }
    busy.current = true;
    setLoading(true);
    await savePlace({
      after: reading.after,
      through: reading.through,
      anchor: { at: last.created_at, id: last.id },
    });
    busy.current = false;
    if (!active.current) return;
    setLoading(false);
    setMode('paused');
  }

  function close() {
    if (busy.current) return;
    setMode('closed');
    setReading(null);
    setFailed(null);
  }

  return {
    open: mode !== 'closed', paused: mode === 'paused', loading, failed: Boolean(failed),
    reading, reactions, setReactions, comments,
    storageReady, storageError, canResume: Boolean(saved), start, resumeReading, next, pause, close,
    retry: () => { if (failed) void load(failed); },
  };
}
