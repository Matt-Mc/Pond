import { useCallback, useEffect, useRef, useState } from 'react';
import { readDraftStorage, writeDraftStorage } from './draftStorage';
import { DraftBook, emptyDraftBook, parseDraftBook, updateActiveDraft, startDraft, removeDraft, PostDraft } from './drafts';

export function useDrafts(userId: string) {
  const [book, setBook] = useState<DraftBook>(emptyDraftBook);
  const current = useRef(book);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);
  const persisted = useRef<string | null>(null);
  const key = `pond.drafts.v1:${userId}`;
  const mounted = useRef(true);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const raw = await readDraftStorage(key);
      const saved = parseDraftBook(raw);
      if (!mounted.current) return;
      current.current = saved;
      persisted.current = raw;
      setBook(saved);
      setReady(true);
    } catch {
      if (mounted.current) setLoadError(true);
    }
  }, [key]);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, [load]);

  const commit = useCallback((next: DraftBook) => {
    current.current = next;
    setBook(next);
    setStatus('saving');
    const version = ++revision.current;
    const serialized = JSON.stringify(next);
    // Serialize writes so a slow photo save cannot overwrite newer typing or a published draft.
    const write = queue.current.catch(() => {}).then(async () => {
      await writeDraftStorage(key, serialized, persisted.current);
      persisted.current = serialized;
    });
    queue.current = write;
    void write.then(() => {
      if (mounted.current && version === revision.current) setStatus('saved');
    }, () => {
      if (mounted.current && version === revision.current) setStatus('error');
    });
    return write;
  }, [key]);

  // Warn before leaving while a write is pending or storage has failed.
  useEffect(() => {
    if (typeof window === 'undefined' || status === 'saved') return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);

  return {
    book, ready, loadError, status, load,
    active: book.drafts.find(draft => draft.id === book.activeId)!,
    update: (updates: Partial<Pick<PostDraft, 'content' | 'imageUris' | 'event'>>) => commit(updateActiveDraft(current.current, updates)),
    start: () => commit(startDraft(current.current)),
    open: (id: string) => commit({ ...current.current, activeId: id }),
    remove: (id: string) => commit(removeDraft(current.current, id)),
    retry: () => commit(current.current),
  };
}
