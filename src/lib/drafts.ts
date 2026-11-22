import { EventDraft, isEventDraft } from './eventDetails';

export interface PostDraft {
  id: string;
  content: string;
  imageUris: string[];
  updatedAt: string;
  event?: EventDraft;
  audience?: { pondId: string; recipientIds: string[] };
}

export interface DraftBook {
  activeId: string;
  drafts: PostDraft[];
}

export function newDraft(): PostDraft {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, content: '', imageUris: [], updatedAt: new Date().toISOString() };
}

export const hasDraftContent = (draft: PostDraft) => Boolean(draft.content.trim() || draft.imageUris.length || draft.event);

export function emptyDraftBook(): DraftBook {
  const draft = newDraft();
  return { activeId: draft.id, drafts: [draft] };
}

export function parseDraftBook(raw: string | null): DraftBook {
  if (raw === null) return emptyDraftBook();
  const value = JSON.parse(raw);
  if (!value || typeof value.activeId !== 'string' || !Array.isArray(value.drafts) ||
    !value.drafts.every((draft: PostDraft) => draft && typeof draft.id === 'string' &&
      typeof draft.content === 'string' && typeof draft.updatedAt === 'string' &&
      Array.isArray(draft.imageUris) && draft.imageUris.every(uri => typeof uri === 'string') &&
      (draft.audience === undefined || (draft.audience && typeof draft.audience.pondId === 'string' &&
        Array.isArray(draft.audience.recipientIds) && draft.audience.recipientIds.length > 0 &&
        draft.audience.recipientIds.every(id => typeof id === 'string'))) &&
      (draft.event === undefined || isEventDraft(draft.event))) ||
    !value.drafts.some((draft: PostDraft) => draft.id === value.activeId)) {
    // Never replace an unreadable book with an empty one: it may contain recoverable writing.
    throw new Error('Saved drafts could not be read.');
  }
  return value;
}

export type DraftUpdates = Partial<Pick<PostDraft, 'content' | 'imageUris' | 'event' | 'audience'>>;

export function updateActiveDraft(book: DraftBook, updates: DraftUpdates): DraftBook {
  return { ...book, drafts: book.drafts.map(draft => draft.id === book.activeId
    ? { ...draft, ...updates, updatedAt: new Date().toISOString() } : draft) };
}

export function startDraft(book: DraftBook): DraftBook {
  const draft = newDraft();
  return { activeId: draft.id, drafts: [...book.drafts.filter(hasDraftContent), draft] };
}

export function removeDraft(book: DraftBook, id: string): DraftBook {
  const remaining = book.drafts.filter(draft => draft.id !== id);
  return id === book.activeId ? startDraft({ activeId: '', drafts: remaining }) : { ...book, drafts: remaining };
}
