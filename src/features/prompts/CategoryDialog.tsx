import { useState } from 'react';
import { PromptDialog } from './PromptDialog';
import type { Category } from './types';

type CategoryAction =
  { kind: 'create' } | { kind: 'rename' | 'remove'; category: Category };

export function CategoryDialog({
  action,
  onDismiss,
  onApply,
}: {
  action: CategoryAction;
  onDismiss: () => void;
  onApply: (name: string) => void;
}) {
  const [name, setName] = useState(
    action.kind === 'create' ? '' : action.category.name,
  );
  const [error, setError] = useState('');
  const removing = action.kind === 'remove';
  const title = removing
    ? 'Delete category?'
    : action.kind === 'rename'
      ? 'Rename category'
      : 'New category';

  return (
    <PromptDialog title={title} onDismiss={onDismiss}>
      <form
        className="prompt-form"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            onApply(name);
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Could not update the library.',
            );
          }
        }}
      >
        {removing ? (
          <p className="prompt-description">
            Prompts in “{name}” will become uncategorized.
          </p>
        ) : (
          <label>
            Category name
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="prompt-error">
            {error}
          </p>
        )}
        <div className="prompt-actions">
          <button type="button" autoFocus={removing} onClick={onDismiss}>
            Cancel
          </button>
          <button
            type="submit"
            className={removing ? 'danger-button' : 'primary-button'}
          >
            {removing ? 'Delete category' : 'Save category'}
          </button>
        </div>
      </form>
    </PromptDialog>
  );
}
