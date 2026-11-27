'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './landing.module.css';

/**
 * Copies a developer-authored string to the clipboard. The button keeps one
 * accessible name and its visible text ("Copy") stays inside that name; the
 * result is spoken through a separate polite status element and shown as a
 * transient, aria-hidden "Copied" note beside the button.
 */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard API is unavailable (an insecure context); nothing to report.
    }
  };

  return (
    <span className={styles.copyGroup}>
      {copied ? (
        <span className={styles.copiedNote} aria-hidden="true">
          Copied
        </span>
      ) : null}
      <button type="button" className={styles.copyButton} onClick={copy} aria-label={label}>
        <span aria-hidden="true">Copy</span>
      </button>
      <span role="status" className={styles.srOnly}>
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </span>
  );
}
