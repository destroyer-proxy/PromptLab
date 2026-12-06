import { clearDraft, writeDraft } from './draftRecovery';
import type { DraftFields, RecoverableDraft } from './draftRecovery';
import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { PromptDraft } from './promptOperations';
import { closeRequest, finishWindowClose } from '../../app/windowClose';
import { normalizeTags } from './organization';
import type { Category, Prompt } from './types';

interface DialogProps {
  title: string;
  children: ReactNode;
  onDismiss: () => void;
}

export function PromptDialog({ title, children, onDismiss }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const window = dialog.current;
    window?.showModal();
    return () => window?.close();
  }, []);

  return (
    <dialog
      className="prompt-dialog"
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}

interface EditorProps {
  prompt?: Prompt;
  recovered?: RecoverableDraft;
  categories: Category[];
  defaultCategory: string;
  onDismiss: () => void;
  onSave: (draft: PromptDraft) => boolean;
}

export function PromptEditor({
  prompt,
  recovered,
  categories,
  defaultCategory,
  onDismiss,
  onSave,
}: EditorProps) {
  const initial: DraftFields = {
    title: prompt?.title ?? '',
    description: prompt?.description ?? '',
    content: prompt?.content ?? '',
    category: prompt ? (prompt.category ?? '') : defaultCategory,
    tags: prompt?.tags ?? [],
  };
  const [draft, setDraft] = useState(() => {
    if (!recovered) return initial;
    const { fields } = recovered;
    return {
      ...fields,
      category: categories.some(({ id }) => id === fields.category)
        ? fields.category
        : '',
    };
  });
  const [draftId] = useState(() => recovered?.id ?? crypto.randomUUID());
  const [recoveryError, setRecoveryError] = useState(false);
  const [discard, setDiscard] = useState<'editor' | 'window' | null>(null);
  const [tag, setTag] = useState(recovered?.pendingTag ?? '');
  const [closeError, setCloseError] = useState(false);
  const [error, setError] = useState('');
  const tagsChanged =
    draft.tags.length !== initial.tags.length ||
    draft.tags.some((label, index) => label !== initial.tags[index]) ||
    tag.trim() !== '';
  const dirty =
    recovered !== undefined ||
    draft.title !== initial.title ||
    draft.description !== initial.description ||
    draft.content !== initial.content ||
    draft.category !== initial.category ||
    tagsChanged;

  useLayoutEffect(() => {
    if (!dirty) return;
    const handleClose = (event: Event) => {
      event.preventDefault();
      setCloseError(false);
      setDiscard('window');
    };
    window.addEventListener(closeRequest, handleClose);
    return () => window.removeEventListener(closeRequest, handleClose);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    const preventLoss = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [dirty]);

  function requestDismiss() {
    if (discard) setDiscard(null);
    else if (dirty) setDiscard('editor');
    else onDismiss();
  }

  function updateDraft(fields: DraftFields, pendingTag = tag) {
    setDraft(fields);
    setTag(pendingTag);
    try {
      const unchanged =
        !recovered &&
        !pendingTag.trim() &&
        fields.title === initial.title &&
        fields.description === initial.description &&
        fields.content === initial.content &&
        fields.category === initial.category &&
        fields.tags.length === initial.tags.length &&
        fields.tags.every((item, index) => item === initial.tags[index]);
      if (unchanged) clearDraft(draftId);
      else
        writeDraft({
          version: 1,
          id: draftId,
          fields,
          pendingTag,
          original: prompt
            ? {
                id: prompt.id,
                updatedAt: prompt.updatedAt,
                category: prompt.category ?? '',
              }
            : null,
        });
      setRecoveryError(false);
    } catch {
      setRecoveryError(true);
    }
  }

  function discardDraft() {
    try {
      clearDraft(draftId);
    } catch {
      setRecoveryError(true);
    }
  }

  function addTag() {
    updateDraft({ ...draft, tags: normalizeTags([...draft.tags, tag]) }, '');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.content.trim()) {
      setError('Enter a title and prompt content.');
      const field = event.currentTarget.elements.namedItem(
        !draft.title.trim() ? 'title' : 'content',
      );
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    setError('');
    const { tags, ...fields } = draft;
    if (
      !onSave(
        tagsChanged
          ? { ...fields, tags: tag.trim() ? [...tags, tag] : tags }
          : fields,
      )
    ) {
      setError(
        'Could not save the library. Your input is still here. Check available storage or whether the library was changed in another window.',
      );
    } else discardDraft();
  }

  return (
    <PromptDialog
      title={prompt ? 'Edit prompt' : 'New prompt'}
      onDismiss={requestDismiss}
    >
      {discard ? (
        <>
          <p role="alert">Discard your unsaved changes?</p>
          {closeError && (
            <p className="prompt-error" role="alert">
              The window could not be closed.
            </p>
          )}
          <div className="prompt-actions">
            <button type="button" autoFocus onClick={() => setDiscard(null)}>
              Keep editing
            </button>
            <button
              type="button"
              className="danger-button"
              onClick={() => {
                discardDraft();
                if (discard === 'window') {
                  void finishWindowClose().catch(() => setCloseError(true));
                } else onDismiss();
              }}
            >
              Discard changes
            </button>
          </div>
        </>
      ) : (
        <form
          className="prompt-form"
          noValidate
          onSubmit={submit}
          onKeyDown={(event) => {
            if (
              (event.ctrlKey || event.metaKey) &&
              !event.altKey &&
              !event.shiftKey &&
              event.key.toLowerCase() === 's' &&
              !event.nativeEvent.isComposing &&
              !event.repeat
            ) {
              event.preventDefault();
              event.currentTarget.requestSubmit();
            }
          }}
        >
          {recovered && (
            <p className="secondary">
              {prompt
                ? 'Recovered an unsaved draft.'
                : 'Recovered an unsaved draft. Saving creates a new prompt.'}
            </p>
          )}
          {recoveryError && (
            <p className="prompt-error" role="status">
              The latest draft changes could not be backed up. Save the prompt
              before closing.
            </p>
          )}
          <label>
            Title
            <input
              autoFocus
              name="title"
              required
              value={draft.title}
              onChange={(event) =>
                updateDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label>
            Description <span className="secondary">(optional)</span>
            <input
              name="description"
              value={draft.description}
              onChange={(event) =>
                updateDraft({ ...draft, description: event.target.value })
              }
            />
          </label>
          <label>
            Prompt content
            <textarea
              name="content"
              required
              rows={7}
              value={draft.content}
              onChange={(event) =>
                updateDraft({ ...draft, content: event.target.value })
              }
            />
          </label>
          <label>
            Category
            <select
              value={draft.category}
              onChange={(event) =>
                updateDraft({ ...draft, category: event.target.value })
              }
            >
              <option value="">Uncategorized</option>
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tags
            <input
              value={tag}
              onChange={(event) => updateDraft(draft, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (tag.trim()) addTag();
                }
              }}
            />
          </label>
          <div className="tag-editor">
            <button type="button" disabled={!tag.trim()} onClick={addTag}>
              Add tag
            </button>
            {draft.tags.map((label, index) => (
              <button
                type="button"
                className="tag-pill"
                key={index}
                aria-label={'Remove tag ' + label}
                onClick={() => {
                  updateDraft({
                    ...draft,
                    tags: draft.tags.filter(
                      (_, position) => position !== index,
                    ),
                  });
                }}
              >
                {label} ×
              </button>
            ))}
          </div>
          <p className="secondary editor-count">
            {draft.content.length.toLocaleString()} characters
          </p>
          {error && (
            <p className="prompt-error" role="alert">
              {error}
            </p>
          )}
          <div className="prompt-actions">
            <button type="button" onClick={requestDismiss}>
              Cancel
            </button>
            <button type="submit" className="primary-button">
              Save prompt
            </button>
          </div>
        </form>
      )}
    </PromptDialog>
  );
}
