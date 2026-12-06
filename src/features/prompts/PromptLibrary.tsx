import {
  clearDraft,
  findOriginalDraftPrompt,
  readDraft,
} from './draftRecovery';
import type { RecoverableDraft } from './draftRecovery';
import {
  canTransferFiles,
  datedFilename,
  fileError,
  saveLibraryFile,
} from '../../app/libraryFiles';
import { DataManagement } from './DataManagement';
import { exportLibrary } from './libraryTransfer';
import { Plus, Star } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import type { ReactNode } from 'react';
import { CategoryDialog } from './CategoryDialog';
import { LibraryNavigation } from './LibraryNavigation';
import {
  matchKey,
  nameCategory,
  normalizeTags,
  removeCategory,
  selectPrompts,
  toggleFavorite,
} from './organization';
import type { Collection, SortOrder } from './organization';
import { PromptDialog, PromptEditor } from './PromptDialog';
import { savePrompt } from './promptOperations';
import type { PromptDraft } from './promptOperations';
import { readPrompts, writePrompts } from './promptStorage';
import type { Category, Prompt } from './types';

interface PromptLibraryProps {
  logo: string;
  settings: ReactNode;
  footer: ReactNode;
}

type LibraryDialog =
  | { kind: 'new'; recovered?: RecoverableDraft }
  | {
      kind: 'view' | 'edit' | 'delete';
      prompt: Prompt;
      recovered?: RecoverableDraft;
    };
type CategoryAction =
  { kind: 'create' } | { kind: 'rename' | 'remove'; category: Category };

const sorts = [
  ['updated', 'Recently updated'],
  ['created', 'Recently created'],
  ['title-asc', 'Title A–Z'],
  ['title-desc', 'Title Z–A'],
] as const;
function previewContent(content: string): string {
  if (content.length <= 240) return content;
  return content.slice(0, 240).replace(/[\uD800-\uDBFF]$/, '') + '…';
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function loadLibrary() {
  try {
    return readPrompts();
  } catch {
    return null;
  }
}

function loadDraft() {
  try {
    return readDraft();
  } catch {
    return null;
  }
}

export function PromptLibrary({ logo, settings, footer }: PromptLibraryProps) {
  const [library, setLibrary] = useState(loadLibrary);
  const [dialog, setDialog] = useState<LibraryDialog | null>(null);
  const [recovered, setRecovered] = useState(loadDraft);
  const [feedback, setFeedback] = useState('');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [categoryAction, setCategoryAction] = useState<CategoryAction | null>(
    null,
  );
  const [collection, setCollection] = useState<Collection>('all');
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState<SortOrder>('updated');
  const prompts = library?.prompts ?? [];
  const categories = library?.categories ?? [];
  const currentCategory = categories.find(
    ({ id }) => collection === `category:${id}`,
  );
  const tagOptions = normalizeTags(prompts.flatMap(({ tags }) => tags)).sort(
    (a, b) => a.localeCompare(b),
  );
  const activeTag = tagOptions.some((label) => matchKey(label) === tag)
    ? tag
    : '';
  const title =
    currentCategory?.name ??
    (collection === 'favorites'
      ? 'Favorites'
      : collection === 'uncategorized'
        ? 'Uncategorized'
        : 'All prompts');
  const ordered = selectPrompts(
    prompts,
    categories,
    collection,
    query,
    activeTag,
    sort,
  );
  const dismiss = () => setDialog(null);

  function openEditor(prompt?: Prompt) {
    const pending = loadDraft();
    if (pending) {
      setRecovered(pending);
      return;
    }
    setDialog(prompt ? { kind: 'edit', prompt } : { kind: 'new' });
  }

  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.repeat ||
      !(event.ctrlKey || event.metaKey) ||
      event.altKey ||
      event.shiftKey ||
      !library ||
      document.querySelector('dialog[open]')
    )
      return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.matches('input, textarea, select'))
    )
      return;
    const key = event.key.toLowerCase();
    if (key === 'n') {
      event.preventDefault();
      openEditor();
    } else if (key === 'k') {
      event.preventDefault();
      document.getElementById('library-search')?.focus();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleShortcut(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  function save(draft: PromptDraft, original?: Prompt) {
    if (!library) return false;
    try {
      const prompt = savePrompt(draft, original);
      const next = original
        ? prompts.map((item) => (item.id === original.id ? prompt : item))
        : [prompt, ...prompts];
      setLibrary(writePrompts(library, next));
      setFeedback(original ? 'Prompt updated.' : 'Prompt created.');
      dismiss();
      return true;
    } catch {
      return false;
    }
  }

  function remove(prompt: Prompt) {
    if (!library) return;
    try {
      setLibrary(
        writePrompts(
          library,
          prompts.filter((item) => item.id !== prompt.id),
        ),
      );
      setFeedback('Prompt deleted.');
      dismiss();
    } catch {
      setDeleteError(true);
    }
  }

  function favorite(prompt: Prompt) {
    if (!library) return;
    try {
      setLibrary(
        writePrompts(
          library,
          prompts.map((item) =>
            item.id === prompt.id ? toggleFavorite(item) : item,
          ),
        ),
      );
      setFeedback(
        prompt.isFavorite ? 'Removed from favorites.' : 'Added to favorites.',
      );
    } catch {
      setFeedback('Could not update favorites. The saved prompt was kept.');
    }
  }

  function applyCategory(name: string) {
    if (!library || !categoryAction) return;
    const original =
      categoryAction.kind === 'create' ? undefined : categoryAction.category;
    const removing = categoryAction.kind === 'remove';
    const category = removing
      ? categoryAction.category
      : nameCategory(categories, name, original?.id);
    const nextCategories = removing
      ? categories.filter(({ id }) => id !== category.id)
      : original
        ? categories.map((item) => (item.id === category.id ? category : item))
        : [...categories, category];
    try {
      const next = removing ? removeCategory(prompts, category.id) : prompts;
      setLibrary(writePrompts(library, next, undefined, nextCategories));
    } catch {
      throw new Error(
        'Could not save the category changes. The saved library was kept.',
      );
    }
    setCategoryAction(null);
    if (removing) setCollection('uncategorized');
    if (!original) setCollection(`category:${category.id}`);
    setFeedback(
      removing
        ? 'Category deleted.'
        : original
          ? 'Category renamed.'
          : 'Category created.',
    );
  }

  async function copy(prompt: Prompt) {
    setFeedback('');
    try {
      await navigator.clipboard.writeText(prompt.content);
      setFeedback('Prompt copied.');
    } catch {
      setFeedback(
        'Could not copy the prompt. You can select and copy its content in the prompt view.',
      );
    }
  }

  return (
    <>
      <LibraryNavigation
        logo={logo}
        settings={
          <>
            {settings}
            <button
              className="data-settings-button"
              type="button"
              onClick={() => setShortcutsOpen(true)}
            >
              Keyboard shortcuts
            </button>
            <button
              className="data-settings-button"
              type="button"
              onClick={() => setDataOpen(true)}
            >
              Data management
            </button>
          </>
        }
        prompts={prompts}
        categories={categories}
        active={collection}
        canManage={library !== null}
        onSelect={(next) => {
          setCollection(next);
          setFeedback('');
        }}
        onCreate={() => setCategoryAction({ kind: 'create' })}
      />
      <div className="workspace flex min-w-0 flex-col">
        <main
          className="library flex flex-1 flex-col"
          id="library"
          tabIndex={-1}
        >
          <header className="library-header">
            <div className="prompt-heading">
              <div className="library-title">
                <h1>{title}</h1>
                <p className="secondary">Your personal prompt library.</p>
              </div>
              {library && (
                <button
                  type="button"
                  id="new-prompt"
                  className="primary-button"
                  onClick={() => openEditor()}
                >
                  <Plus size={17} aria-hidden="true" /> New prompt
                </button>
              )}
            </div>
            {library && (
              <div className="library-controls">
                <div className="library-search">
                  <input
                    type="search"
                    id="library-search"
                    aria-label="Search prompts"
                    placeholder="Search prompts…"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery('')}>
                      Clear search
                    </button>
                  )}
                </div>
                <select
                  aria-label="Filter by tag"
                  value={activeTag}
                  onChange={(event) => setTag(event.target.value)}
                >
                  <option value="">All tags</option>
                  {tagOptions.map((label) => (
                    <option key={matchKey(label)} value={matchKey(label)}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Sort prompts"
                  value={sort}
                  onChange={(event) => {
                    const option = sorts.find(
                      ([value]) => value === event.target.value,
                    );
                    if (option) setSort(option[0]);
                  }}
                >
                  {sorts.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {library && currentCategory && (
              <div className="prompt-actions category-actions">
                <button
                  type="button"
                  onClick={() =>
                    setCategoryAction({
                      kind: 'rename',
                      category: currentCategory,
                    })
                  }
                >
                  Rename category
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCategoryAction({
                      kind: 'remove',
                      category: currentCategory,
                    })
                  }
                >
                  Delete category
                </button>
              </div>
            )}
          </header>
          {dialog?.kind !== 'view' && (
            <p className="prompt-feedback" role="status">
              {feedback}
            </p>
          )}
          {!library ? (
            <section className="prompt-list">
              <p className="prompt-error" role="alert">
                The saved library could not be read. No changes were written.
                Check storage availability, then try again.
              </p>
              <button type="button" onClick={() => setDataOpen(true)}>
                Open data management
              </button>
            </section>
          ) : ordered.length === 0 ? (
            <section
              className="empty-state grid flex-1 place-content-center justify-items-center text-center"
              aria-labelledby="empty-title"
            >
              <img src={logo} width="80" height="80" alt="" />
              <h2 id="empty-title">
                {query.trim() || activeTag
                  ? 'No results'
                  : collection === 'all'
                    ? 'No prompts yet'
                    : 'No prompts here'}
              </h2>
              <p className="secondary">
                {query.trim() || activeTag
                  ? 'Try another search or clear your filters.'
                  : collection === 'all'
                    ? 'Create a prompt to start your library.'
                    : 'Prompts in this collection will appear here.'}
              </p>
            </section>
          ) : (
            <ul className="prompt-list" aria-label="Saved prompts">
              {ordered.map((prompt) => (
                <li className="prompt-item" key={prompt.id}>
                  <h2>
                    <button
                      className="prompt-title"
                      type="button"
                      onClick={() => {
                        setFeedback('');
                        setDialog({ kind: 'view', prompt });
                      }}
                    >
                      {prompt.title}
                    </button>
                  </h2>
                  {prompt.description && (
                    <p className="prompt-preview">{prompt.description}</p>
                  )}
                  <p className="prompt-preview prompt-excerpt">
                    {previewContent(prompt.content)}
                  </p>
                  {prompt.tags.length > 0 && (
                    <ul className="prompt-tags" aria-label="Tags">
                      {normalizeTags(prompt.tags).map((label) => (
                        <li key={matchKey(label)}>{label}</li>
                      ))}
                    </ul>
                  )}
                  <div className="prompt-item-footer">
                    <time className="secondary" dateTime={prompt.updatedAt}>
                      Updated {dateFormat.format(new Date(prompt.updatedAt))}
                    </time>
                    <div className="prompt-actions">
                      <button
                        type="button"
                        title="Favorite"
                        aria-label={'Favorite ' + prompt.title}
                        aria-pressed={prompt.isFavorite}
                        onClick={() => favorite(prompt)}
                      >
                        <Star
                          size={15}
                          aria-hidden="true"
                          fill={prompt.isFavorite ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button type="button" onClick={() => void copy(prompt)}>
                        Copy
                      </button>
                      <button type="button" onClick={() => openEditor(prompt)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(false);
                          setDialog({ kind: 'delete', prompt });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {recovered && library && !dataOpen && !dialog && !shortcutsOpen && (
            <PromptDialog
              title="Recover unsaved draft?"
              onDismiss={() => setRecovered(null)}
            >
              <p className="prompt-description">
                Continue the recovered draft or discard it. The saved library
                stays unchanged until you save the editor.
              </p>
              <p role="status">{feedback}</p>
              <div className="prompt-actions">
                <button
                  type="button"
                  autoFocus
                  className="primary-button"
                  onClick={() => {
                    const prompt = findOriginalDraftPrompt(recovered, prompts);
                    setDialog(
                      prompt
                        ? { kind: 'edit', prompt, recovered }
                        : { kind: 'new', recovered },
                    );
                    setRecovered(null);
                    setFeedback('');
                  }}
                >
                  Restore draft
                </button>
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => {
                    try {
                      clearDraft(recovered.id);
                      setRecovered(null);
                      setFeedback('Draft discarded.');
                    } catch {
                      setFeedback('Could not discard the recovery record.');
                    }
                  }}
                >
                  Discard draft
                </button>
              </div>
            </PromptDialog>
          )}
          {dialog?.kind === 'new' && (
            <PromptEditor
              {...(dialog.recovered ? { recovered: dialog.recovered } : {})}
              categories={categories}
              defaultCategory={currentCategory?.id ?? ''}
              onDismiss={dismiss}
              onSave={save}
            />
          )}
          {dialog?.kind === 'edit' && (
            <PromptEditor
              {...(dialog.recovered ? { recovered: dialog.recovered } : {})}
              prompt={dialog.prompt}
              categories={categories}
              defaultCategory=""
              onDismiss={dismiss}
              onSave={(draft) => save(draft, dialog.prompt)}
            />
          )}
          {dialog?.kind === 'view' && (
            <PromptDialog
              title={dialog.prompt.title}
              onDismiss={() => {
                if (!exporting) dismiss();
              }}
            >
              {dialog.prompt.description && (
                <p className="prompt-description secondary">
                  {dialog.prompt.description}
                </p>
              )}
              <pre className="prompt-content">{dialog.prompt.content}</pre>
              <p role="status">{feedback}</p>
              <div className="prompt-actions">
                <button
                  type="button"
                  autoFocus
                  disabled={exporting}
                  onClick={dismiss}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={exporting}
                  onClick={() => void copy(dialog.prompt)}
                >
                  Copy prompt
                </button>
                {library && canTransferFiles() && (
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={async () => {
                      setExporting(true);
                      setFeedback('');
                      try {
                        const saved = await saveLibraryFile(
                          datedFilename('prompt'),
                          exportLibrary(library, dialog.prompt),
                        );
                        setFeedback(
                          saved ? 'Prompt exported.' : 'Export canceled.',
                        );
                      } catch (cause) {
                        setFeedback(
                          fileError(cause, 'The prompt could not be exported.'),
                        );
                      } finally {
                        setExporting(false);
                      }
                    }}
                  >
                    Export prompt
                  </button>
                )}
              </div>
            </PromptDialog>
          )}
          {dialog?.kind === 'delete' && (
            <PromptDialog title="Delete prompt?" onDismiss={dismiss}>
              <p className="prompt-description">
                “{dialog.prompt.title}” will be permanently deleted.
              </p>
              {deleteError && (
                <p className="prompt-error" role="alert">
                  Could not update the saved library. The prompt was kept.
                </p>
              )}
              <div className="prompt-actions">
                <button type="button" autoFocus onClick={dismiss}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => remove(dialog.prompt)}
                >
                  Delete prompt
                </button>
              </div>
            </PromptDialog>
          )}
          {shortcutsOpen && (
            <PromptDialog
              title="Keyboard shortcuts"
              onDismiss={() => setShortcutsOpen(false)}
            >
              <dl className="shortcut-list">
                <dt>New prompt</dt>
                <dd>
                  <kbd>Ctrl / ⌘</kbd> + <kbd>N</kbd>
                </dd>
                <dt>Focus search</dt>
                <dd>
                  <kbd>Ctrl / ⌘</kbd> + <kbd>K</kbd>
                </dd>
                <dt>Save prompt from the editor</dt>
                <dd>
                  <kbd>Ctrl / ⌘</kbd> + <kbd>S</kbd>
                </dd>
                <dt>Dismiss dialog</dt>
                <dd>
                  <kbd>Esc</kbd>
                </dd>
              </dl>
              <div className="prompt-actions">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setShortcutsOpen(false)}
                >
                  Close
                </button>
              </div>
            </PromptDialog>
          )}
          {dataOpen && (
            <DataManagement
              library={library}
              onChange={setLibrary}
              onDismiss={() => setDataOpen(false)}
              onReload={() => {
                const next = loadLibrary();
                setLibrary(next);
                if (
                  !next?.categories.some(
                    ({ id }) => collection === 'category:' + id,
                  ) &&
                  collection.startsWith('category:')
                ) {
                  setCollection('all');
                }
                return next !== null;
              }}
            />
          )}
          {categoryAction && (
            <CategoryDialog
              action={categoryAction}
              onDismiss={() => setCategoryAction(null)}
              onApply={applyCategory}
            />
          )}
        </main>
        {footer}
      </div>
    </>
  );
}
