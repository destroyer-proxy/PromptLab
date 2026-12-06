declare global {
  interface Window {
    __TAURI__?: {
      core: {
        invoke: <T = unknown>(
          command: string,
          args?: Record<string, unknown>,
        ) => Promise<T>;
      };
    };
  }
}

export const closeRequest = 'promptlab:close-request';

export async function finishWindowClose(): Promise<void> {
  if (!window.__TAURI__) throw new Error('Native window unavailable.');
  await window.__TAURI__.core.invoke('finish_window_close');
}
