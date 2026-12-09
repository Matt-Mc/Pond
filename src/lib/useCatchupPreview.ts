import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PostCommentPreview, PostWithProfile, ReactionGroup } from '../types/database';
import { comparePostTimes, parseCatchupResume, type CatchupCursor, type CatchupPageRequest, type CatchupResume } from './catchup';
import { getPostCommentsBatch } from './comments';
import { getCatchupPreviewPage } from './feed';
import { getPostReactionSummaries } from './reactions';

type Reading = { after: string | null; through: string | null; posts: PostWithProfile[]; next: CatchupCursor | null; anchorLost: boolean; offeredIds: string[] };

export function useCatchupPreview(accountId: string, checkpoint: string | null, markCheckpoint: (through: string, offeredIds: string[]) => Promise<boolean>) {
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
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    active.current = true;
    void AsyncStorage.getItem(key)
      .then(v => active.current && setResume(parseCatchupResume(v)))
      .catch(() => active.current && setStorageError(true))
      .finally(() => active.current && setStorageReady(true));
    return () => { active.current = false; };
  }, [key]);

  const saved = resume && (!checkpoint || comparePostTimes(checkpoint, resume.through) < 0) ? resume : null;
  const isCurrent = (op: symbol) => active.current && pending.current === op;
  const begin = () => { if (!active.current || pending.current) return null; const op = Symbol(); pending.current = op; setLoading(true); return op; };
  const finish = (op: symbol) => { if (isCurrent(op)) { pending.current = null; setLoading(false); } };

  const savePlace = (place: CatchupResume | null, op: symbol) => {
    const p = writes.current.then(async () => {
      if (!isCurrent(op)) return;
      setResume(place);
      try {
        if (place) await AsyncStorage.setItem(key, JSON.stringify(place));
        else await AsyncStorage.removeItem(key);
        if (isCurrent(op)) setStorageError(false);
      } catch { if (isCurrent(op)) setStorageError(true); }
    });
    writes.current = p;
    return p;
  };

  async function load(request: CatchupPageRequest) {
    const op = begin();
    if (!op) return;
    setMode('reading'); setFailed(null); setMarkProblem(null);
    try {
      const append = request.kind === 'next';
      const page = await getCatchupPreviewPage(accountId, request);
      if (!isCurrent(op)) return;
      const ids = page.posts.map(p => p.id);
      const [newR, newC] = ids.length ? await Promise.all([getPostReactionSummaries(ids), getPostCommentsBatch(ids)]) : [{}, {}];
      if (!isCurrent(op)) return;
      const prior = request.kind === 'resume' ? saved?.offeredIds : append ? reading?.offeredIds : undefined;
      const offeredIds = [...new Set([...(prior ?? []), ...ids])];
      const first = page.posts[0];
      setReading(prev => ({
        after: request.after, through: page.through,
        posts: append && prev ? [...prev.posts, ...page.posts] : page.posts,
        next: page.next, anchorLost: request.kind === 'resume' && first?.id !== request.cursor.id, offeredIds,
      }));
      setReactions(prev => append ? { ...prev, ...newR } : newR);
      setComments(prev => append ? { ...prev, ...newC } : newC);
      if (first && page.through) await savePlace({ after: request.after, through: page.through, anchor: { at: first.created_at, id: first.id }, offeredIds }, op);
      else if (request.kind === 'start') await savePlace(null, op);
    } catch { if (isCurrent(op)) setFailed(request); }
    finally { finish(op); }
  }

  const close = () => { pending.current = null; setLoading(false); setMode('closed'); setReading(null); setFailed(null); setMarkProblem(null); };

  async function pause() {
    if (pending.current) return;
    const last = reading?.posts[reading.posts.length - 1];
    if (!reading?.through || !last) { close(); return; }
    const op = begin();
    if (!op) return;
    await savePlace({ after: reading.after, through: reading.through, anchor: { at: last.created_at, id: last.id }, offeredIds: reading.offeredIds }, op);
    if (isCurrent(op)) { setMode('paused'); finish(op); }
  }

  async function mark() {
    if (mode !== 'reading' || !reading?.through || reading.next || failed || markProblem === 'review') return;
    const op = begin();
    if (!op) return;
    setMarkProblem(null);
    try {
      const ok = await markCheckpoint(reading.through, reading.offeredIds);
      if (!isCurrent(op)) return;
      if (ok) close(); else setMarkProblem('review');
    } catch { if (isCurrent(op)) setMarkProblem('failed'); }
    finally { finish(op); }
  }

  return {
    open: mode !== 'closed', paused: mode === 'paused', loading, failed: Boolean(failed),
    reading, reactions, setReactions, comments, storageReady, storageError, canResume: Boolean(saved),
    start: () => void load({ kind: 'start', after: checkpoint }),
    resumeReading: () => {
      if (!saved) return;
      const after = checkpoint && (!saved.after || comparePostTimes(checkpoint, saved.after) > 0) ? checkpoint : saved.after;
      void load({ kind: 'resume', after, through: saved.through, cursor: saved.anchor });
    },
    next: () => { if (reading?.next && reading.through) void load({ kind: 'next', after: reading.after, through: reading.through, cursor: reading.next }); },
    pause, close, mark, markProblem,
    review: () => { if (reading?.through) void load({ kind: 'review', after: reading.after, through: reading.through }); },
    retry: () => { if (failed) void load(failed); },
  };
}
