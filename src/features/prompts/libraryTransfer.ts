import { matchKey } from './organization.ts';
import {
  decodeLibrary,
  isCategory,
  isPrompt,
  isTimestamp,
} from './promptStorage.ts';
import type { Snapshot } from './promptStorage.ts';
import type { Category, Prompt } from './types';

type Library = Pick<Snapshot, 'prompts' | 'categories'>;
const maxBytes = 24 * 1024 * 1024;
const maxPrompts = 50_000;
const maxCategories = 25_000;

function portablePrompt(prompt: Prompt): Prompt {
  const {
    id,
    title,
    content,
    description,
    category,
    tags,
    isFavorite,
    createdAt,
    updatedAt,
  } = prompt;
  return {
    id,
    title,
    content,
    ...(description === undefined ? {} : { description }),
    ...(category === undefined ? {} : { category }),
    tags,
    isFavorite,
    createdAt,
    updatedAt,
  };
}

export function exportLibrary(
  library: Library,
  prompt?: Prompt,
  now = new Date(),
): string {
  const exportedAt = now.toISOString();
  const prompts = prompt ? [prompt] : library.prompts;
  const categories = prompt
    ? library.categories.filter(({ id }) => id === prompt.category)
    : library.categories;
  return (
    JSON.stringify(
      {
        format: 'promptlab',
        formatVersion: 1,
        schemaVersion: 2,
        exportedAt,
        kind: prompt ? 'prompt' : 'library',
        prompts: prompts.map(portablePrompt),
        categories: categories.map(({ id, name }) => ({ id, name })),
      },
      null,
      2,
    ) + '\n'
  );
}

function duplicateIds(records: { id: string }[]): number {
  return records.length - new Set(records.map(({ id }) => id)).size;
}

export function parseExport(raw: string): Library {
  if (
    raw.length > maxBytes ||
    new TextEncoder().encode(raw).length > maxBytes
  ) {
    throw new Error('The import file exceeds 24 MiB.');
  }
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The file is malformed JSON. No records were imported.');
  }
  if (
    typeof data !== 'object' ||
    data === null ||
    !('format' in data) ||
    data.format !== 'promptlab' ||
    !('formatVersion' in data) ||
    data.formatVersion !== 1 ||
    !('schemaVersion' in data) ||
    (data.schemaVersion !== 1 && data.schemaVersion !== 2) ||
    !('kind' in data) ||
    (data.kind !== 'library' && data.kind !== 'prompt')
  ) {
    throw new Error('Unsupported PromptLab export format or schema version.');
  }
  if (
    !('exportedAt' in data) ||
    !isTimestamp(data.exportedAt) ||
    !('prompts' in data) ||
    !Array.isArray(data.prompts) ||
    (data.schemaVersion === 2 &&
      (!('categories' in data) || !Array.isArray(data.categories)))
  ) {
    throw new Error('Invalid export metadata or record lists.');
  }
  const categoryRecords: unknown[] =
    data.schemaVersion === 2 &&
    'categories' in data &&
    Array.isArray(data.categories)
      ? data.categories
      : [];
  if (
    data.prompts.length > maxPrompts ||
    categoryRecords.length > maxCategories
  ) {
    throw new Error('The file exceeds the prompt or category count limit.');
  }
  const prompts = data.prompts.filter(isPrompt);
  const categories = categoryRecords.filter(isCategory);
  const invalid =
    data.prompts.length +
    categoryRecords.length -
    prompts.length -
    categories.length;
  const duplicates = duplicateIds(prompts) + duplicateIds(categories);
  if (invalid || duplicates) {
    throw new Error(
      `File rejected. ${data.prompts.length} prompts, ${categoryRecords.length} categories, ${invalid} invalid records, ${duplicates} duplicate identifiers.`,
    );
  }
  try {
    const library = decodeLibrary({
      version: data.schemaVersion,
      prompts,
      categories,
    });
    if (
      data.kind === 'prompt' &&
      (library.prompts.length !== 1 ||
        library.categories.some(
          ({ id }) => id !== library.prompts[0]?.category,
        ))
    ) {
      throw new Error('Invalid individual prompt export.');
    }
    return {
      prompts: library.prompts.map(portablePrompt),
      categories: library.categories.map(({ id, name }) => ({ id, name })),
    };
  } catch {
    throw new Error(
      `File rejected. ${prompts.length} prompts and ${categories.length} categories include invalid category names, associations, or export scope.`,
    );
  }
}

function freshId(reserved: Set<string>): string {
  let id = crypto.randomUUID();
  while (reserved.has(id)) id = crypto.randomUUID();
  reserved.add(id);
  return id;
}

export function planMerge(current: Library, incoming: Library) {
  const categoriesByName = new Map(
    current.categories.map((category) => [matchKey(category.name), category]),
  );
  const categoryIds = new Set(current.categories.map(({ id }) => id));
  const reservedCategories = new Set([
    ...categoryIds,
    ...incoming.categories.map(({ id }) => id),
  ]);
  const categoryMap = new Map<string, string>();
  const addedCategories: Category[] = [];
  let reusedCategories = 0;
  let categoryConflicts = 0;

  for (const category of incoming.categories) {
    const key = matchKey(category.name);
    const existing = categoriesByName.get(key);
    if (existing) {
      categoryMap.set(category.id, existing.id);
      reusedCategories++;
      continue;
    }
    let id = category.id;
    if (categoryIds.has(id)) {
      id = freshId(reservedCategories);
      categoryConflicts++;
    }
    const added = { ...category, id };
    categoryIds.add(id);
    categoriesByName.set(key, added);
    categoryMap.set(category.id, id);
    addedCategories.push(added);
  }

  const byId = new Map(current.prompts.map((prompt) => [prompt.id, prompt]));
  const reservedPrompts = new Set([
    ...byId.keys(),
    ...incoming.prompts.map(({ id }) => id),
  ]);
  const fingerprint = (prompt: Prompt) =>
    JSON.stringify(portablePrompt({ ...prompt, id: '' }));
  const payloads = new Set(current.prompts.map(fingerprint));
  const addedPrompts: Prompt[] = [];
  let skippedPrompts = 0;
  let conflictingPrompts = 0;
  let copiedConflicts = 0;
  for (const prompt of incoming.prompts) {
    const adjusted = { ...prompt };
    if (prompt.category !== undefined) {
      const id = categoryMap.get(prompt.category);
      if (id === undefined)
        throw new Error('An imported prompt refers to a missing category.');
      adjusted.category = id;
    }
    const existing = byId.get(adjusted.id);
    if (existing) {
      const key = fingerprint(adjusted);
      if (fingerprint(existing) !== key) conflictingPrompts++;
      if (payloads.has(key)) {
        skippedPrompts++;
        continue;
      }
      adjusted.id = freshId(reservedPrompts);
      copiedConflicts++;
      payloads.add(key);
    }
    addedPrompts.push(adjusted);
  }
  return {
    prompts: [...current.prompts, ...addedPrompts],
    categories: [...current.categories, ...addedCategories],
    addedPrompts: addedPrompts.length,
    addedCategories: addedCategories.length,
    skippedPrompts,
    conflictingPrompts,
    copiedConflicts,
    reusedCategories,
    categoryConflicts,
  };
}

export async function prepareImport(
  current: Library,
  pick: () => Promise<string | null>,
) {
  const raw = await pick();
  if (raw === null) return null;
  const incoming = parseExport(raw);
  return {
    plan: planMerge(current, incoming),
    prompts: incoming.prompts.length,
    categories: incoming.categories.length,
  };
}
