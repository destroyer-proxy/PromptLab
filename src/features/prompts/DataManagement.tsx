import { useState } from 'react';
import {
  canTransferFiles,
  datedFilename,
  fileError,
  pickLibraryFile,
  saveLibraryFile,
} from '../../app/libraryFiles';
import { exportLibrary, prepareImport } from './libraryTransfer';
import { PromptDialog } from './PromptDialog';
import {
  backupAndReset,
  readRecoveryData,
  writePrompts,
} from './promptStorage';
import type { Snapshot } from './promptStorage';

interface Props {
  library: Snapshot | null;
  onChange: (next: Snapshot) => void;
  onReload: () => boolean;
  onDismiss: () => void;
}

type Preview = NonNullable<Awaited<ReturnType<typeof prepareImport>>> & {
  snapshot: Snapshot;
};

function inspectRecovery() {
  try {
    return { raw: readRecoveryData(), unavailable: false };
  } catch {
    return { raw: null, unavailable: true };
  }
}

export function DataManagement({
  library,
  onChange,
  onReload,
  onDismiss,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [recovery, setRecovery] = useState(inspectRecovery);
  const desktop = canTransferFiles();

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await operation();
    } catch (cause) {
      setError(fileError(cause, 'The operation could not finish.'));
    } finally {
      setBusy(false);
    }
  }

  function startImport(snapshot: Snapshot) {
    void run(async () => {
      setPreview(null);
      const result = await prepareImport(snapshot, pickLibraryFile);
      if (result === null) {
        setStatus('Import canceled.');
        return;
      }
      setPreview({ ...result, snapshot });
    });
  }

  function applyImport(current: Preview) {
    const { plan, snapshot } = current;
    setError('');
    try {
      const saved = writePrompts(
        snapshot,
        plan.prompts,
        undefined,
        plan.categories,
      );
      onChange(saved);
      setPreview(null);
      setStatus(
        `Import complete. Added ${plan.addedPrompts} prompts and ${plan.addedCategories} categories.`,
      );
    } catch {
      setError(
        'Could not save the merge. The library was kept. Check available storage or reload the library before retrying.',
      );
    }
  }

  return (
    <PromptDialog
      title="Data management"
      onDismiss={() => {
        if (!busy) onDismiss();
      }}
    >
      <div className="data-panel" aria-busy={busy}>
        <p className="secondary">
          Exported files are unencrypted and may contain sensitive prompt
          content.
        </p>
        {!desktop && (
          <p className="secondary">
            File operations are available in the desktop application.
          </p>
        )}
        {library ? (
          <>
            <p>
              {library.prompts.length} prompts · {library.categories.length}{' '}
              categories
            </p>
            {!preview && desktop && (
              <div className="prompt-actions data-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const saved = await saveLibraryFile(
                        datedFilename('library'),
                        exportLibrary(library),
                      );
                      setStatus(
                        saved ? 'Library exported.' : 'Export canceled.',
                      );
                    })
                  }
                >
                  Export library
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => startImport(library)}
                >
                  Import library
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <p>
              The saved library could not be read. Prompt and category counts
              are unavailable.
            </p>
            {recovery.raw !== null && desktop ? (
              <>
                <p className="secondary">
                  Save the unreadable data before attempting manual recovery. A
                  reset starts an empty library and requires a fresh backup.
                </p>
                {confirmReset ? (
                  <div>
                    <p role="alert">
                      Reset the unreadable library after saving its raw backup?
                    </p>
                    <div className="prompt-actions data-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmReset(false)}
                      >
                        Keep library
                      </button>
                      <button
                        type="button"
                        className="danger-button"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            const raw = recovery.raw;
                            if (raw === null) return;
                            const next = await backupAndReset(raw, (contents) =>
                              saveLibraryFile(
                                datedFilename('recovery'),
                                contents,
                              ),
                            );
                            if (next === null) {
                              setStatus(
                                'Backup canceled. The library was kept.',
                              );
                              return;
                            }
                            setConfirmReset(false);
                            onChange(next);
                            setStatus(
                              'Raw backup saved. The library was reset.',
                            );
                          })
                        }
                      >
                        Save backup and reset
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="prompt-actions data-actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const raw = recovery.raw;
                          if (raw === null) return;
                          const saved = await saveLibraryFile(
                            datedFilename('recovery'),
                            raw,
                          );
                          setStatus(
                            saved
                              ? 'Raw backup saved. Keep this file for manual recovery.'
                              : 'Backup canceled.',
                          );
                        })
                      }
                    >
                      Export raw backup
                    </button>
                    <button
                      type="button"
                      className="danger-button"
                      disabled={busy}
                      onClick={() => setConfirmReset(true)}
                    >
                      Reset unreadable library
                    </button>
                  </div>
                )}
              </>
            ) : recovery.unavailable ? (
              <p className="secondary">
                Storage is unavailable. Reopen PromptLab or check the WebView
                profile before trying again.
              </p>
            ) : (
              <p className="secondary">
                Reload the library to check its current state.
              </p>
            )}
          </>
        )}
        {preview && (
          <section aria-labelledby="import-preview-title">
            <h3 id="import-preview-title">Import preview</h3>
            <p>
              {preview.prompts} prompts · {preview.categories} categories · 0
              invalid records
            </p>
            <ul>
              <li>
                {preview.plan.addedPrompts} prompts and{' '}
                {preview.plan.addedCategories} categories will be added.
              </li>
              <li>
                {preview.plan.skippedPrompts} duplicate prompts will be skipped.
              </li>
              <li>
                {preview.plan.conflictingPrompts} prompt ID conflicts ·{' '}
                {preview.plan.copiedConflicts} new copies.
              </li>
              <li>
                {preview.plan.reusedCategories} matching categories will be
                reused · {preview.plan.categoryConflicts} category IDs will
                change.
              </li>
            </ul>
            <p className="secondary">
              Existing records will be kept. New conflicting prompts use a new
              ID.
            </p>
            <div className="prompt-actions data-actions">
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setError('');
                  setStatus('Import canceled.');
                }}
              >
                Cancel import
              </button>
              {(preview.plan.addedPrompts > 0 ||
                preview.plan.addedCategories > 0) && (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => applyImport(preview)}
                >
                  Merge library
                </button>
              )}
            </div>
          </section>
        )}
        {error && (
          <p role="alert" className="prompt-error">
            {error}
          </p>
        )}
        <p role="status">{busy ? 'Waiting for the file operation…' : status}</p>
        <div className="prompt-actions">
          {!busy && (!library || error) && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setConfirmReset(false);
                setError('');
                setRecovery(inspectRecovery());
                setStatus(
                  onReload()
                    ? 'Library reloaded.'
                    : 'The library is still unreadable.',
                );
              }}
            >
              Reload library
            </button>
          )}
          <button type="button" disabled={busy} onClick={onDismiss}>
            Close
          </button>
        </div>
      </div>
    </PromptDialog>
  );
}
