import assert from 'node:assert/strict';
import { test } from 'node:test';
import { savePrompt } from './promptOperations.ts';
import {
  promptStorageKey,
  readPrompts,
  writePrompts,
} from './promptStorage.ts';

function memoryStorage(raw = null) {
  return {
    getItem(key) {
      assert.equal(key, promptStorageKey);
      return raw;
    },
    setItem(key, value) {
      assert.equal(key, promptStorageKey);
      raw = value;
    },
  };
}

const content = '  First line\n\n  Last line  \n';
const draft = { title: ' Example ', description: ' Context ', content };

test('creates stable records and preserves content and metadata when editing', () => {
  const original = savePrompt(draft);
  assert.notEqual(savePrompt(draft).id, original.id);
  assert.equal(original.title, 'Example');
  assert.equal(original.content, content);
  const edited = savePrompt(
    { ...draft, description: '', title: 'Edited' },
    {
      ...original,
      tags: ['sample'],
      category: 'Work',
      isFavorite: true,
      updatedAt: '2000-01-01T00:00:00.000Z',
    },
  );
  assert.equal(edited.id, original.id);
  assert.equal(edited.createdAt, original.createdAt);
  assert.ok(edited.updatedAt > '2000-01-01T00:00:00.000Z');
  assert.equal(edited.description, undefined);
  assert.equal(edited.category, 'Work');
  assert.equal(edited.isFavorite, true);
  assert.deepEqual(edited.tags, ['sample']);
});

test('rejects whitespace-only required fields', () => {
  assert.throws(
    () => savePrompt({ ...draft, title: '  ' }),
    /title and prompt content/,
  );
  assert.throws(
    () => savePrompt({ ...draft, content: ' \n\t ' }),
    /title and prompt content/,
  );
});

test('restores exact content and persists deletions', () => {
  const storage = memoryStorage();
  const prompt = savePrompt(draft);
  const saved = writePrompts(readPrompts(storage), [prompt], storage);
  assert.deepEqual(readPrompts(storage), saved);
  assert.equal(readPrompts(storage).prompts[0].content, content);
  writePrompts(saved, [], storage);
  assert.deepEqual(readPrompts(storage).prompts, []);
});

test('rejects malformed, unsupported, and duplicate records without changing data', () => {
  const prompt = savePrompt(draft);
  for (const raw of [
    '{invalid',
    JSON.stringify({ version: 2, prompts: [] }),
    JSON.stringify({ version: 1, prompts: [{ ...prompt, tags: [1] }] }),
    JSON.stringify({ version: 1, prompts: [prompt, prompt] }),
  ]) {
    const storage = memoryStorage(raw);
    assert.throws(() => readPrompts(storage));
    assert.equal(storage.getItem(promptStorageKey), raw);
  }
});

test('propagates read, serialization, and write failures and protects a stale snapshot', () => {
  const storage = memoryStorage();
  const snapshot = readPrompts(storage);
  const prompt = savePrompt(draft);
  const cyclic = { ...prompt, extra: {} };
  cyclic.extra = cyclic;
  assert.throws(() => writePrompts(snapshot, [cyclic], storage));
  assert.throws(
    () =>
      readPrompts({
        ...storage,
        getItem() {
          throw new Error('Denied');
        },
      }),
    /Denied/,
  );
  assert.throws(
    () =>
      writePrompts(snapshot, [prompt], {
        ...storage,
        setItem() {
          throw new Error('Quota');
        },
      }),
    /Quota/,
  );
  assert.equal(storage.getItem(promptStorageKey), null);
  writePrompts(snapshot, [prompt], storage);
  assert.throws(() => writePrompts(snapshot, [], storage), /changed/);
  assert.deepEqual(readPrompts(storage).prompts, [prompt]);
});

const {
  matchKey,
  nameCategory,
  normalizeTags,
  removeCategory,
  selectPrompts,
  toggleFavorite,
} = await import('./organization.ts');

test('creates and renames categories and rejects blank or duplicate Unicode names', () => {
  const category = nameCategory([], '  İstanbul  ', 'cat-a');
  assert.deepEqual(category, { id: 'cat-a', name: 'İstanbul' });
  assert.throws(() => nameCategory([category], 'istanbul'), /already exists/);
  assert.throws(() => nameCategory([category], ' '), /Enter/);
  assert.deepEqual(nameCategory([category], ' Travel ', category.id), {
    id: category.id,
    name: 'Travel',
  });
});

test('deleting a category keeps its prompts and other metadata', () => {
  const prompt = savePrompt({ ...draft, category: 'removed', tags: ['A'] });
  const other = savePrompt({ ...draft, category: 'other' });
  const [reassigned, untouched] = removeCategory([prompt, other], 'removed');
  assert.equal(reassigned.category, undefined);
  assert.deepEqual({ ...reassigned, category: 'removed' }, prompt);
  assert.equal(untouched, other);
});

test('tag normalization and favorite toggling preserve unrelated prompt fields', () => {
  assert.deepEqual(normalizeTags(['  İŞ ', 'iş', '  ', 'Cafe\u0301', 'CAFÉ']), [
    'İŞ',
    'Cafe\u0301',
  ]);
  const prompt = savePrompt({ ...draft, tags: ['Alpha', ' alpha ', 'Beta'] });
  assert.deepEqual(prompt.tags, ['Alpha', 'Beta']);
  assert.deepEqual(toggleFavorite(prompt), { ...prompt, isFavorite: true });
  assert.deepEqual(toggleFavorite(toggleFavorite(prompt)), prompt);
});

test('matches case and Unicode across all searchable fields and combines filters', () => {
  const categories = [{ id: 'x', name: 'İstanbul' }];
  const main = {
    ...savePrompt({
      title: 'IĞDIR',
      description: 'Cafe\u0301',
      content: 'ΣΧΕΔΙΟ',
      category: 'x',
      tags: ['İŞ'],
    }),
    isFavorite: true,
  };
  const other = savePrompt({ ...draft, tags: ['İŞ'] });
  for (const query of ['ığdır', 'CAFÉ', 'σχεδιο', 'istanbul', 'iş']) {
    assert.deepEqual(
      selectPrompts(
        [other, main],
        categories,
        'favorites',
        query,
        matchKey('İŞ'),
        'updated',
      ),
      [main],
    );
  }
  assert.deepEqual(
    selectPrompts(
      [other, main],
      categories,
      'category:x',
      'Cafe\u0301',
      '',
      'updated',
    ),
    [main],
  );
  assert.deepEqual(
    selectPrompts(
      [other, main],
      categories,
      'uncategorized',
      '',
      '',
      'updated',
    ),
    [other],
  );
  assert.deepEqual(
    selectPrompts(
      [other, main],
      categories,
      'category:x',
      'wrong',
      '',
      'updated',
    ),
    [],
  );
});

test('sorts independently by title, creation, and update and leaves input order intact', () => {
  const b = {
    ...savePrompt({ ...draft, title: 'Beta' }),
    createdAt: '2025-01-03T00:00:00Z',
    updatedAt: '2025-01-03T00:00:00Z',
  };
  const a = {
    ...savePrompt({ ...draft, title: 'Alpha' }),
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-04T00:00:00Z',
  };
  const source = [b, a];
  for (const [sort, expected] of [
    ['title-asc', [a, b]],
    ['title-desc', [b, a]],
    ['created', [b, a]],
    ['updated', [a, b]],
  ]) {
    assert.deepEqual(selectPrompts(source, [], 'all', '', '', sort), expected);
    assert.deepEqual(source, [b, a]);
  }
});

test('migrates Phase 02 records in memory and keeps source and metadata until a write succeeds', () => {
  const legacy = {
    ...savePrompt(draft),
    category: 'İş',
    tags: ['Beta', ' beta '],
    isFavorite: true,
  };
  const second = { ...savePrompt(draft), category: 'iş' };
  const raw = JSON.stringify({ version: 1, prompts: [legacy, second] });
  const storage = memoryStorage(raw);
  const snapshot = readPrompts(storage);
  assert.equal(storage.getItem(promptStorageKey), raw);
  assert.deepEqual(snapshot.categories, [{ id: 'legacy-1', name: 'İş' }]);
  assert.deepEqual(snapshot.prompts, [
    { ...legacy, category: 'legacy-1' },
    { ...second, category: 'legacy-1' },
  ]);
  const rename = [{ id: 'legacy-1', name: 'Work' }];
  assert.throws(
    () =>
      writePrompts(
        snapshot,
        snapshot.prompts,
        {
          ...storage,
          setItem() {
            throw new Error('Quota');
          },
        },
        rename,
      ),
    /Quota/,
  );
  assert.equal(storage.getItem(promptStorageKey), raw);
  const saved = writePrompts(snapshot, snapshot.prompts, storage, rename);
  assert.equal(JSON.parse(storage.getItem(promptStorageKey)).version, 2);
  assert.deepEqual(readPrompts(storage), saved);
});

test('blocks malformed category tables and dangling associations in schema 2', () => {
  const prompt = { ...savePrompt(draft), category: 'missing' };
  for (const categories of [
    [],
    [{ id: 'missing', name: '' }],
    [
      { id: 'missing', name: 'One' },
      { id: 'two', name: 'ONE' },
    ],
  ]) {
    const raw = JSON.stringify({ version: 2, prompts: [prompt], categories });
    const storage = memoryStorage(raw);
    assert.throws(() => readPrompts(storage));
    assert.equal(storage.getItem(promptStorageKey), raw);
  }
});

const { exportLibrary, parseExport, planMerge, prepareImport } =
  await import('./libraryTransfer.ts');
const { backupAndReset, readRecoveryData } = await import('./promptStorage.ts');
const {
  clearDraft,
  draftStorageKey,
  findOriginalDraftPrompt,
  readDraft,
  writeDraft,
} = await import('./draftRecovery.ts');

function transferFixture() {
  const category = { id: 'category-1', name: 'İş' };
  const prompt = {
    ...savePrompt({
      ...draft,
      content: 'İlk\n\n  Σχέδιο  \n',
      category: category.id,
      tags: ['İş'],
    }),
    isFavorite: true,
  };
  return { prompts: [prompt], categories: [category] };
}

test('exports all public prompt fields and round-trips UTF-8 and multiline content', () => {
  const library = transferFixture();
  const expected = { ...library.prompts[0] };
  library.prompts[0].localPath = 'excluded';
  library.categories[0].other = 'excluded';
  const raw = exportLibrary(
    library,
    undefined,
    new Date('2026-11-30T00:00:00Z'),
  );
  const file = JSON.parse(raw);
  assert.equal(file.format, 'promptlab');
  assert.equal(file.formatVersion, 1);
  assert.equal(file.schemaVersion, 2);
  assert.equal(file.exportedAt, '2026-11-30T00:00:00.000Z');
  assert.equal(file.kind, 'library');
  assert.ok(!raw.includes('excluded'));
  assert.deepEqual(parseExport('\uFEFF' + raw), {
    prompts: [expected],
    categories: [{ id: 'category-1', name: 'İş' }],
  });
});

test('an individual export includes only its prompt and associated category', () => {
  const library = transferFixture();
  library.prompts.push(savePrompt({ ...draft, title: 'Unrelated title' }));
  library.categories.push({ id: 'other', name: 'Unrelated category' });
  const raw = exportLibrary(library, library.prompts[0]);
  assert.equal(JSON.parse(raw).kind, 'prompt');
  assert.ok(!raw.includes('Unrelated'));
  assert.deepEqual(parseExport(raw), {
    prompts: [library.prompts[0]],
    categories: [library.categories[0]],
  });
  const saved = memoryStorage();
  const snapshot = readPrompts(saved);
  const plan = planMerge(snapshot, parseExport(raw));
  writePrompts(snapshot, plan.prompts, saved, plan.categories);
  assert.deepEqual(readPrompts(saved).prompts, [library.prompts[0]]);
});

test('rejects malformed, unsupported, oversized, duplicate and invalid export data', () => {
  const file = JSON.parse(exportLibrary(transferFixture()));
  assert.throws(() => parseExport('bad JSON'), /malformed JSON/);
  assert.throws(() => parseExport(' '.repeat(24 * 1024 * 1024 + 1)), /exceeds/);
  assert.throws(
    () => parseExport(JSON.stringify({ ...file, formatVersion: 99 })),
    /Unsupported/,
  );
  assert.throws(
    () =>
      parseExport(
        JSON.stringify({
          ...file,
          prompts: [...file.prompts, ...file.prompts],
        }),
      ),
    /1 duplicate identifiers/,
  );
  assert.throws(
    () =>
      parseExport(
        JSON.stringify({
          ...file,
          prompts: [{ ...file.prompts[0], updatedAt: 'invalid' }],
        }),
      ),
    /1 invalid records/,
  );
  assert.throws(
    () => parseExport(JSON.stringify({ ...file, categories: [] })),
    /associations/,
  );
  assert.throws(
    () =>
      parseExport(
        JSON.stringify({
          ...file,
          categories: [...file.categories, { id: 'different', name: 'iş' }],
        }),
      ),
    /category names/,
  );
  assert.throws(
    () =>
      parseExport(
        JSON.stringify({
          ...file,
          categories: [...file.categories, ...file.categories],
        }),
      ),
    /1 duplicate identifiers/,
  );
});

test('merges category names, reassigns ID collisions, and skips duplicate and repeated conflict imports', () => {
  const current = transferFixture();
  const incoming = {
    prompts: [
      { ...current.prompts[0], content: 'Different content' },
      { ...current.prompts[0], id: 'second' },
    ],
    categories: [{ id: 'category-1', name: 'Other' }],
  };
  const plan = planMerge(current, incoming);
  assert.equal(plan.categoryConflicts, 1);
  assert.equal(plan.conflictingPrompts, 1);
  assert.equal(plan.copiedConflicts, 1);
  assert.deepEqual(plan.prompts[0], current.prompts[0]);
  assert.notEqual(plan.prompts[1].id, incoming.prompts[0].id);
  assert.equal(plan.prompts[1].category, plan.categories[1].id);
  assert.equal(plan.prompts[2].category, plan.categories[1].id);
  const repeated = planMerge(plan, incoming);
  assert.equal(repeated.addedPrompts, 0);
  assert.equal(repeated.addedCategories, 0);
  assert.equal(repeated.skippedPrompts, 2);
  const duplicate = planMerge(current, {
    prompts: current.prompts,
    categories: [{ id: 'category-1', name: 'iş' }],
  });
  assert.equal(duplicate.skippedPrompts, 1);
  assert.equal(duplicate.reusedCategories, 1);
});

test('a legacy schema export resolves old category names without changing prompt metadata', () => {
  const file = JSON.parse(exportLibrary(transferFixture()));
  const legacy = { ...file.prompts[0], category: 'İş' };
  const first = parseExport(
    JSON.stringify({
      ...file,
      schemaVersion: 1,
      prompts: [legacy],
      categories: undefined,
    }),
  );
  assert.equal(first.categories[0].name, 'İş');
  assert.deepEqual(first.prompts[0], {
    ...legacy,
    category: first.categories[0].id,
  });
});

test('canceling selection or leaving a merge in preview does not write storage', async () => {
  const storage = memoryStorage();
  const snapshot = readPrompts(storage);
  assert.equal(await prepareImport(snapshot, async () => null), null);
  const pending = await prepareImport(snapshot, async () =>
    exportLibrary(transferFixture()),
  );
  assert.equal(pending.plan.addedPrompts, 1);
  assert.equal(storage.getItem(promptStorageKey), null);
  assert.throws(
    () =>
      writePrompts(
        snapshot,
        pending.plan.prompts,
        {
          ...storage,
          setItem() {
            throw new Error('Quota');
          },
        },
        pending.plan.categories,
      ),
    /Quota/,
  );
  assert.equal(storage.getItem(promptStorageKey), null);
});

test('corruption reset requires an unchanged raw value and confirmed successful backup', async () => {
  const corrupted = '{broken';
  const storage = memoryStorage(corrupted);
  assert.equal(readRecoveryData(storage), corrupted);
  assert.equal(
    await backupAndReset(corrupted, async () => false, storage),
    null,
  );
  await assert.rejects(
    backupAndReset(
      corrupted,
      async () => {
        throw new Error('Disk full');
      },
      storage,
    ),
    /Disk full/,
  );
  assert.equal(storage.getItem(promptStorageKey), corrupted);
  const newer = '{"version":2,"prompts":[],"categories":[]}';
  await assert.rejects(
    backupAndReset(
      corrupted,
      async () => {
        storage.setItem(promptStorageKey, newer);
        return true;
      },
      storage,
    ),
    /changed and was kept/,
  );
  assert.equal(storage.getItem(promptStorageKey), newer);
  await assert.rejects(
    backupAndReset(newer, async () => true, storage),
    /changed/,
  );
  storage.setItem(promptStorageKey, corrupted);
  const snapshot = await backupAndReset(
    corrupted,
    async (raw) => {
      assert.equal(raw, corrupted);
      return true;
    },
    storage,
  );
  assert.deepEqual(snapshot.prompts, []);
  assert.equal(readRecoveryData(storage), null);
});

test('draft storage stays separate, rejects competing edits and clears on matching ID', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const prompt = transferFixture().prompts[0];
  const recoverable = {
    version: 1,
    id: 'draft-1',
    fields: { ...draft, category: prompt.category, tags: ['İş'] },
    pendingTag: 'Pending',
    original: {
      id: prompt.id,
      updatedAt: prompt.updatedAt,
      category: prompt.category,
    },
  };
  writeDraft(recoverable, storage);
  assert.deepEqual(readDraft(storage), recoverable);
  assert.equal(storage.getItem(promptStorageKey), null);
  assert.throws(
    () => writeDraft({ ...recoverable, id: 'another' }, storage),
    /Another draft/,
  );
  assert.equal(findOriginalDraftPrompt(recoverable, [prompt]), prompt);
  assert.equal(
    findOriginalDraftPrompt(recoverable, [{ ...prompt, category: undefined }]),
    undefined,
  );
  assert.throws(
    () =>
      writeDraft(
        {
          ...recoverable,
          fields: { ...recoverable.fields, content: 'a'.repeat(300000) },
        },
        storage,
      ),
    /limit/,
  );
  assert.deepEqual(readDraft(storage), recoverable);
  clearDraft('another', storage);
  assert.ok(values.has(draftStorageKey));
  clearDraft(recoverable.id, storage);
  assert.equal(readDraft(storage), null);
});
