'use client';

// Live demo for the Theming guide (theming/index.mdx). It is a client file
// because an uncontrolled ThemeProvider is a persisted store. The nested
// provider has its OWN storage key (`panux-ui-theme-demo`), so it is
// independent of the docs site's controlled, `next-themes`-driven provider:
// choosing a mode here persists under that key and reloads with it, and it
// never touches the site's theme. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).

import { ThemeProvider, useTheme, type ThemePreference } from '@panux-ui/react';
import { useId } from 'react';
import { Example } from './Example';
import styles from './ThemingDemos.module.css';

const choices: Array<{ value: ThemePreference; label: string }> = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'contrast', label: 'Contrast' },
  { value: 'system', label: 'System' },
];

function ThemeChoice() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const name = useId();
  return (
    <>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Theme for this box</legend>
        {choices.map((choice) => (
          <label key={choice.value} className={styles.choice}>
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={theme === choice.value}
              onChange={() => setTheme(choice.value)}
            />
            {choice.label}
          </label>
        ))}
      </fieldset>
      <p className={styles.status} aria-live="polite">
        Preference: {theme}. Applied: {resolvedTheme}.
      </p>
    </>
  );
}

export function ThemeProviderUncontrolledExample() {
  return (
    <Example>
      <ThemeProvider storageKey="panux-ui-theme-demo" className={styles.surface}>
        <ThemeChoice />
      </ThemeProvider>
    </Example>
  );
}
