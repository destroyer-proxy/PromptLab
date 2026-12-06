import { matchKey } from './organization.ts';
import type { Category, Prompt } from './types';

export const promptStorageKey = 'promptlab:library';

export interface Snapshot {
  prompts: Prompt[];
  categories: Category[];
  raw: string | null;
}

type StorageAccess = Pick<Storage, 'getItem' | 'setItem'>;

export function isTimestamp(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

export function isPrompt(value: unknown): value is Prompt {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    !!value.id.trim() &&
    'title' in value &&
    typeof value.title === 'string' &&
    !!value.title.trim() &&
    'content' in value &&
    typeof value.content === 'string' &&
    !!value.content.trim() &&
    (!('description' in value) || typeof value.description === 'string') &&
    (!('category' in value) || typeof value.category === 'string') &&
    'tags' in value &&
    Array.isArray(value.tags) &&
    value.tags.every((tag) => typeof tag === 'string') &&
    'isFavorite' in value &&
    typeof value.isFavorite === 'boolean' &&
    'createdAt' in value &&
    isTimestamp(value.createdAt) &&
    'updatedAt' in value &&
    isTimestamp(value.updatedAt)
  );
}

export function isCategory(value: unknown): value is Category {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    !!value.id.trim() &&
    'name' in value &&
    typeof value.name === 'string' &&
    !!value.name &&
    value.name === value.name.trim()
  );
}

export function readPrompts(storage: StorageAccess = localStorage): Snapshot {
  const raw = storage.getItem(promptStorageKey);
  if (raw === null) return { prompts: [], categories: [], raw };

  return { ...decodeLibrary(JSON.parse(raw)), raw };
}

export function decodeLibrary(data: unknown): Omit<Snapshot, 'raw'> {
  if (
    typeof data !== 'object' ||
    data === null ||
    !('version' in data) ||
    (data.version !== 1 && data.version !== 2) ||
    !('prompts' in data) ||
    !Array.isArray(data.prompts) ||
    !data.prompts.every(isPrompt) ||
    new Set(data.prompts.map((prompt) => prompt.id)).size !==
      data.prompts.length
  ) {
    throw new Error('Invalid or unsupported prompt library.');
  }

  if (data.version === 1) {
    const categories = new Map<string, Category>();
    const prompts = data.prompts.map((prompt) => {
      if (prompt.category === undefined) return prompt;
      const name = prompt.category.trim();
      if (!name) {
        const next = { ...prompt };
        delete next.category;
        return next;
      }
      const key = matchKey(name);
      let category = categories.get(key);
      if (!category) {
        category = { id: `legacy-${categories.size + 1}`, name };
        categories.set(key, category);
      }
      return { ...prompt, category: category.id };
    });
    return { prompts, categories: [...categories.values()] };
  }

  if (
    !('categories' in data) ||
    !Array.isArray(data.categories) ||
    !data.categories.every(isCategory)
  ) {
    throw new Error('Invalid categories.');
  }
  const ids = new Set(data.categories.map(({ id }) => id));
  const names = new Set(data.categories.map(({ name }) => matchKey(name)));
  if (
    ids.size !== data.categories.length ||
    names.size !== data.categories.length ||
    data.prompts.some(
      ({ category }) => category !== undefined && !ids.has(category),
    )
  ) {
    throw new Error('Invalid category associations.');
  }

  return { prompts: data.prompts, categories: data.categories };
}

export function writePrompts(
  previous: Snapshot,
  prompts: Prompt[],
  storage: StorageAccess = localStorage,
  categories = previous.categories,
): Snapshot {
  if (storage.getItem(promptStorageKey) !== previous.raw) {
    throw new Error('The stored library changed.');
  }
  const raw = JSON.stringify({ version: 2, prompts, categories });
  storage.setItem(promptStorageKey, raw);
  return { prompts, categories, raw };
}

export function readRecoveryData(
  storage: StorageAccess = localStorage,
): string | null {
  const raw = storage.getItem(promptStorageKey);
  if (raw === null) return null;
  try {
    decodeLibrary(JSON.parse(raw));
  } catch {
    return raw;
  }
  return null;
}

export async function backupAndReset(
  raw: string,
  saveBackup: (raw: string) => Promise<boolean>,
  storage: StorageAccess = localStorage,
): Promise<Snapshot | null> {
  if (readRecoveryData(storage) !== raw) {
    throw new Error(
      'The stored library changed. Reload it before trying again.',
    );
  }
  if (!(await saveBackup(raw))) return null;
  if (readRecoveryData(storage) !== raw) {
    throw new Error(
      'Backup saved. The library changed and was kept. Reload it before trying again.',
    );
  }
  try {
    return writePrompts({ prompts: [], categories: [], raw }, [], storage);
  } catch {
    throw new Error(
      'Backup saved. The library could not be reset and was kept.',
    );
  }
}
