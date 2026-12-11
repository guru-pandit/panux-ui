'use client';

// Docs scaffolding shared by NativeSelectDemos.tsx, NumberInputDemos.tsx and SliderDemos.tsx. It is
// not named `*Demos.tsx`, so the demo-source generator does not glob it, and nothing here is shown in
// a Code tab except the name of a component a demo renders. The readout prints what the DOM says,
// never what the demo believes.

import { useEffect, useRef, useState } from 'react';
import styles from './ToggleDemos.module.css';

/**
 * A readout line of the listed attributes of an element found INSIDE the element just before it (its
 * previous sibling), re-read when one changes. `selector` picks the element: the hidden range input of
 * a slider thumb, the visible spinbutton of a number input, the select itself. Put it right after the
 * Root it describes.
 */
export function InnerAttributes({
  selector,
  names,
}: {
  selector: string;
  names: readonly string[];
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [text, setText] = useState('');
  const key = names.join('|');
  useEffect(() => {
    const host = ref.current?.previousElementSibling;
    const element = host?.matches(selector) ? host : host?.querySelector(selector);
    if (!element) return undefined;
    const list = key.split('|');
    const read = () => {
      setText(
        list
          .map((name) => {
            const value = element.getAttribute(name);
            return `${name}=${value === null ? 'absent' : JSON.stringify(value)}`;
          })
          .join('  '),
      );
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(element, { attributes: true, attributeFilter: [...list] });
    return () => observer.disconnect();
  }, [selector, key]);
  return (
    <p ref={ref} className={styles.readout} aria-hidden="true" data-inner-attributes="">
      {text}
    </p>
  );
}

/**
 * The value a form would receive for each `name` of the closest `<form>`, read from a FormData at the
 * time the form changes, so it prints what the browser would submit. Render it INSIDE the form.
 */
export function FormDataReadout({ names }: { names: readonly string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [text, setText] = useState('');
  const key = names.join('|');
  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form) return undefined;
    const list = key.split('|');
    const read = () => {
      const data = new FormData(form);
      setText(
        list
          .map((name) => {
            const values = data.getAll(name);
            return `${name}=${JSON.stringify(values.length === 1 ? values[0] : values)}`;
          })
          .join('  '),
      );
    };
    read();
    const events = [
      'input',
      'change',
      'reset',
      'blur',
      'click',
      'keyup',
      'pointermove',
      'pointerup',
    ] as const;
    // A reset restores the values after the event, so read once more on the next tick.
    const later = () => setTimeout(read, 0);
    for (const name of events) form.addEventListener(name, later, true);
    return () => {
      for (const name of events) form.removeEventListener(name, later, true);
    };
  }, [key]);
  return (
    <p ref={ref} className={styles.readout} aria-hidden="true" data-formdata-readout="">
      {text}
    </p>
  );
}
