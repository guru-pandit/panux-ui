'use client';

// Docs scaffolding shared by FormDemos.tsx. It is not named `*Demos.tsx`, so the demo-source
// generator does not glob it, and nothing here is shown in a Code tab except the name of a
// component a demo renders. Each readout prints what the DOM says, never what the demo
// believes: the attributes of the real <form>, the real focused element and the real
// announcer region.

import { useEffect, useRef, useState } from 'react';
import { useAnnouncerText } from './ButtonDemoHelpers';
import styles from './FormDemos.module.css';

const LIFECYCLE_ATTRIBUTES = ['data-state', 'data-invalid', 'data-validating', 'aria-busy'];

/**
 * The lifecycle attributes of the closest `<form>`, re-read when one changes. Render it INSIDE the
 * Form it describes. An absent attribute prints as `absent`, an empty one as `""`.
 */
export function FormAttributes() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form) return undefined;
    const read = () => {
      setText(
        LIFECYCLE_ATTRIBUTES.map((name) => {
          const value = form.getAttribute(name);
          return `${name}=${value === null ? 'absent' : JSON.stringify(value)}`;
        }).join('  '),
      );
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(form, { attributes: true, attributeFilter: LIFECYCLE_ATTRIBUTES });
    return () => observer.disconnect();
  }, []);
  return (
    <p ref={ref} className={styles.readout} aria-hidden="true" data-form-attributes="">
      {text}
    </p>
  );
}

/** The `name` of the element that holds focus, re-read on every focus change. */
export function FocusReadout() {
  const [name, setName] = useState('(none)');
  useEffect(() => {
    const read = () => {
      const active = document.activeElement;
      const label =
        active instanceof HTMLElement && active !== document.body
          ? (active.getAttribute('name') ?? active.tagName.toLowerCase())
          : '(none)';
      setName(label);
    };
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', read);
    return () => {
      document.removeEventListener('focusin', read);
      document.removeEventListener('focusout', read);
    };
  }, []);
  return (
    <p className={styles.readout} aria-hidden="true" data-focus-readout="">
      Focus is on: <code>{name}</code>
    </p>
  );
}

/** What the polite announcer region holds now: what a screen reader would be told. */
export function Announced() {
  const announced = useAnnouncerText();
  return (
    <p className={styles.readout} aria-hidden="true" data-announced="">
      Announcer holds: <code>{announced === '' ? '(empty)' : `"${announced}"`}</code>
    </p>
  );
}
