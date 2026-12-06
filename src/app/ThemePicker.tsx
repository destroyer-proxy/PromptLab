import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from './theme';

const options = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
] as const;

interface ThemePickerProps {
  value: ThemePreference;
  onChange: (value: ThemePreference) => void;
}

export function ThemePicker({ value, onChange }: ThemePickerProps) {
  return (
    <fieldset className="theme-picker">
      <legend className="theme-label">Appearance</legend>
      <div className="theme-options grid grid-cols-3">
        {options.map(({ value: option, label, Icon }) => (
          <label
            className="theme-option relative flex items-center justify-center"
            key={option}
          >
            <input
              className="sr-only"
              type="radio"
              name="appearance"
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
