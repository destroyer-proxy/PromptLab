export type ThemePreference = 'system' | 'light' | 'dark';

const storageKey = 'promptlab:appearance:v1';

export function readTheme(): ThemePreference {
  try {
    const theme = localStorage.getItem(storageKey);
    return theme === 'light' || theme === 'dark' ? theme : 'system';
  } catch {
    return 'system';
  }
}

export function saveTheme(theme: ThemePreference): void {
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Theme selection still works for the current session.
  }
}
