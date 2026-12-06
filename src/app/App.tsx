import { useState } from 'react';
import { version } from '../../package.json';
import { PromptLibrary } from '../features/prompts/PromptLibrary';
import { ThemePicker } from './ThemePicker';
import { readTheme, saveTheme } from './theme';

const logo = `${import.meta.env.BASE_URL}branding/promptlab.svg`;

export function App() {
  const [theme, setTheme] = useState(readTheme);
  return (
    <div className="app-shell" data-theme={theme}>
      <PromptLibrary
        logo={logo}
        settings={
          <ThemePicker
            value={theme}
            onChange={(nextTheme) => {
              setTheme(nextTheme);
              saveTheme(nextTheme);
            }}
          />
        }
        footer={
          <footer className="status-bar flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="status-dot" aria-hidden="true" />
              Local workspace
            </span>
            <span className="font-mono">v{version}</span>
          </footer>
        }
      />
    </div>
  );
}
