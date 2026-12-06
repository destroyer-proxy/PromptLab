function bridge() {
  const core = window.__TAURI__?.core;
  if (!core)
    throw new Error('Library file operations require the desktop application.');
  return core;
}

export const canTransferFiles = () => !!window.__TAURI__;

export async function pickLibraryFile(): Promise<string | null> {
  return bridge().invoke<string | null>('pick_library_file');
}

export async function saveLibraryFile(
  filename: string,
  contents: string,
): Promise<boolean> {
  return bridge().invoke<boolean>('save_library_file', { filename, contents });
}

export function fileError(error: unknown, fallback: string): string {
  return error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : fallback;
}

export function datedFilename(
  kind: 'library' | 'prompt' | 'recovery',
  now = new Date(),
): string {
  return `promptlab-${kind}-${now.toISOString().slice(0, 10)}.${kind === 'recovery' ? 'txt' : 'json'}`;
}
