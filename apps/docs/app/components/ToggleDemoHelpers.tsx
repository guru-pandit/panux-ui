'use client';

// Docs scaffolding shared by CheckboxDemos.tsx, RadioDemos.tsx and SwitchDemos.tsx. It is not
// named `*Demos.tsx`, so the demo-source generator does not glob it, and nothing here is shown in a
// Code tab except the name of a component a demo renders. Each readout prints what the DOM says,
// never what the demo believes: the attributes of the real element, its measured size, the real
// announcer region.

import { useEffect, useRef, useState, type RefObject } from 'react';
import styles from './ToggleDemos.module.css';

/** The measured width and height of an element, re-read when it resizes, as `W x Hpx`. */
export function useMeasuredSize(ref: RefObject<HTMLElement | null>): string {
  const [text, setText] = useState('');
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const round = (value: number) => Math.round(value * 100) / 100;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setText(`${round(rect.width)} x ${round(rect.height)}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return text;
}

/** A readout line under a demo. aria-hidden, because the control itself is what assistive technology reads. */
export function Readout({ children }: { children: React.ReactNode }) {
  return (
    <p className={styles.readout} aria-hidden="true">
      {children}
    </p>
  );
}

/**
 * A readout line of the listed attributes of the element just before it (its previous sibling),
 * re-read when one changes. Put it right after the Root it describes, so a demo can keep its
 * Switch.Root tree inline and still print what the DOM holds.
 */
export function SiblingAttributes({ names }: { names: readonly string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [text, setText] = useState('');
  const key = names.join('|');
  useEffect(() => {
    const element = ref.current?.previousElementSibling;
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
  }, [key]);
  return (
    <p ref={ref} className={styles.readout} aria-hidden="true" data-sibling-attributes="">
      {text}
    </p>
  );
}
