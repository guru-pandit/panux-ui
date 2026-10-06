'use client';

import { setPreviewDirection, usePreviewDirection } from './previewDirection';
import styles from './PreviewDirectionToggle.module.css';

/**
 * Docs-only toggle that flips the Example preview panes to right-to-left —
 * and nothing else (not the docs chrome, not `<html dir>`, not any Code
 * tab). One native `<button aria-pressed>`: Enter and Space activate it
 * natively, no key handler needed.
 *
 * The visible text is "RTL"; the accessible name is "RTL previews", which
 * contains the visible text (WCAG 2.5.3 Label in Name) and says what it
 * acts on. Hydration-safe by construction: `usePreviewDirection()` returns
 * `'ltr'` for the server and the hydration render, so the button renders
 * unpressed first and then re-renders pressed if the stored choice is RTL.
 */
export function PreviewDirectionToggle() {
  const direction = usePreviewDirection();
  const pressed = direction === 'rtl';

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={pressed}
      aria-label="RTL previews"
      title="Preview examples right-to-left"
      onClick={() => setPreviewDirection(pressed ? 'ltr' : 'rtl')}
    >
      RTL
    </button>
  );
}
