'use client';

import { useTheme } from '@panux-ui/react';
import type { ThemeMode } from '@panux-ui/tokens';
import { useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import styles from './ThemeSwitcher.module.css';

const MODES: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'light', label: 'Light', icon: '☀' },
  { value: 'dark', label: 'Dark', icon: '☾' },
  { value: 'contrast', label: 'Contrast', icon: '◐' },
];

const subscribeNever = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * The docs site's one theme switcher. `useTheme()` here is Panux's, but the
 * `ThemeProvider` behind it is controlled from `next-themes` by
 * `DocsThemeBridge`, so `setTheme` hands the choice to `next-themes`, which
 * re-themes the docs chrome and every example in place and persists it under
 * the shared `panux-ui-theme` key (the controlled provider writes nothing).
 *
 * Implements the WAI-ARIA APG radio group: roving tabindex (only the checked
 * radio is a tab stop), Arrow keys move focus and select, Home/End jump to
 * the first/last. Pass it through `DocsLayout`'s `themeSwitch.component`
 * (it is also rendered directly on the home page, `app/page.tsx`).
 *
 * Hydration: the server cannot know the stored mode, so the server render and
 * the hydration render both show nothing checked (a `useSyncExternalStore`
 * flag flips after hydration), then it re-renders with the real value. This
 * keeps `aria-checked` identical across the two renders.
 */
export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(subscribeNever, getClientSnapshot, getServerSnapshot);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const checkedIndex = hydrated ? MODES.findIndex((mode) => mode.value === theme) : -1;
  // Roving tabindex: the checked radio, or the first one when none is checked.
  const tabStop = checkedIndex === -1 ? 0 : checkedIndex;

  const select = (index: number) => {
    const next = (index + MODES.length) % MODES.length;
    const mode = MODES[next];
    if (!mode) return;
    refs.current[next]?.focus();
    setTheme(mode.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        select(index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        select(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        select(0);
        break;
      case 'End':
        event.preventDefault();
        select(MODES.length - 1);
        break;
    }
  };

  return (
    <div role="radiogroup" aria-label="Theme" className={styles.group}>
      {MODES.map(({ value, label, icon }, index) => (
        <button
          key={value}
          ref={(node) => {
            refs.current[index] = node;
          }}
          type="button"
          role="radio"
          className={styles.radio}
          aria-checked={checkedIndex === index}
          aria-label={label}
          title={label}
          tabIndex={tabStop === index ? 0 : -1}
          onClick={() => setTheme(value)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          <span aria-hidden="true">{icon}</span>
        </button>
      ))}
    </div>
  );
}
