import type { Prompt } from './types';

export const draftStorageKey = 'promptlab:draft';
const maxDraftLength = 256 * 1024;
type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface DraftFields {
  title: string;
  description: string;
  content: string;
  category: string;
  tags: string[];
}

export interface RecoverableDraft {
  version: 1;
  id: string;
  fields: DraftFields;
  pendingTag: string;
  original: { id: string; updatedAt: string; category: string } | null;
}

export function readDraft(
  storage: DraftStorage = localStorage,
): RecoverableDraft | null {
  const raw = storage.getItem(draftStorageKey);
  if (raw === null) return null;
  const draft: unknown = JSON.parse(raw);
  if (
    typeof draft !== 'object' ||
    draft === null ||
    !('version' in draft) ||
    draft.version !== 1 ||
    !('id' in draft) ||
    typeof draft.id !== 'string' ||
    !('pendingTag' in draft) ||
    typeof draft.pendingTag !== 'string' ||
    !('fields' in draft) ||
    !isDraftFields(draft.fields) ||
    !('original' in draft) ||
    !isOriginal(draft.original)
  ) {
    throw new Error('The draft recovery record is unreadable.');
  }
  return {
    version: 1,
    id: draft.id,
    fields: draft.fields,
    pendingTag: draft.pendingTag,
    original: draft.original,
  };
}

function isDraftFields(fields: unknown): fields is DraftFields {
  return (
    typeof fields === 'object' &&
    fields !== null &&
    'title' in fields &&
    typeof fields.title === 'string' &&
    'description' in fields &&
    typeof fields.description === 'string' &&
    'content' in fields &&
    typeof fields.content === 'string' &&
    'category' in fields &&
    typeof fields.category === 'string' &&
    'tags' in fields &&
    Array.isArray(fields.tags) &&
    fields.tags.every((tag) => typeof tag === 'string')
  );
}

function isOriginal(
  original: unknown,
): original is RecoverableDraft['original'] {
  return (
    original === null ||
    (typeof original === 'object' &&
      'id' in original &&
      typeof original.id === 'string' &&
      'updatedAt' in original &&
      typeof original.updatedAt === 'string' &&
      'category' in original &&
      typeof original.category === 'string')
  );
}

export function writeDraft(
  draft: RecoverableDraft,
  storage: DraftStorage = localStorage,
): void {
  const existing = readDraft(storage);
  if (existing && existing.id !== draft.id)
    throw new Error('Another draft is waiting for recovery.');
  const raw = JSON.stringify(draft);
  if (raw.length > maxDraftLength)
    throw new Error('The draft exceeds the recovery limit.');
  storage.setItem(draftStorageKey, raw);
}

export function clearDraft(
  id: string,
  storage: DraftStorage = localStorage,
): void {
  if (readDraft(storage)?.id === id) storage.removeItem(draftStorageKey);
}

export function findOriginalDraftPrompt(
  draft: RecoverableDraft,
  prompts: Prompt[],
): Prompt | undefined {
  const original = draft.original;
  if (!original) return undefined;
  return prompts.find(
    (prompt) =>
      prompt.id === original.id &&
      prompt.updatedAt === original.updatedAt &&
      (prompt.category ?? '') === original.category,
  );
}
