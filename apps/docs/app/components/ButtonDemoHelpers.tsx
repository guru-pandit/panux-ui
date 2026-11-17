'use client';

// Docs scaffolding shared by ButtonDemos.tsx, IconButtonDemos.tsx and
// CloseButtonDemos.tsx. It is not named `*Demos.tsx`, so the demo-source
// generator does not glob it, and nothing here is shown in a Code tab except the
// name of a component or hook a demo calls.

import { Text, useTheme } from '@panux-ui/react';
import { useEffect, useRef, useState } from 'react';
import styles from './ButtonDemos.module.css';

// The announcer is one global `div[data-panux-announcer]` appended to <body> on
// the first announcement, holding a polite and an assertive live region. This
// reads the polite one. The outer observer waits for the root to appear (and
// re-attaches if something replaces it); the inner one follows its text.
export function useAnnouncerText() {
  const [text, setText] = useState('');
  useEffect(() => {
    let root: Element | null = null;
    let inner: MutationObserver | undefined;
    const read = () => {
      const region = document.querySelector('[data-panux-announcer] [aria-live="polite"]');
      setText(region?.textContent ?? '');
    };
    const attach = () => {
      const next = document.querySelector('[data-panux-announcer]');
      if (next === root) return;
      inner?.disconnect();
      root = next;
      if (!root) return;
      inner = new MutationObserver(read);
      inner.observe(root, { childList: true, characterData: true, subtree: true });
      read();
    };
    const outer = new MutationObserver(attach);
    outer.observe(document.body, { childList: true });
    attach();
    return () => {
      outer.disconnect();
      inner?.disconnect();
    };
  }, []);
  return text;
}

// The line under an async demo: what the polite announcer region holds right
// now, so a sighted reader can see what a screen reader would be told. It is
// aria-hidden because the real region is the one that is announced.
export function AnnouncerReadout() {
  const announced = useAnnouncerText();
  return (
    <Text as="p" size="sm" aria-hidden="true">
      Announcer region holds: {announced === '' ? '(empty)' : `"${announced}"`}
    </Text>
  );
}

// The mode of the docs site's own ThemeProvider, so the density panes follow it
// (a dark site gives dark panes). `useTheme` throws outside a provider, and the
// all-demos axe test renders the demos with none, so that case falls back to
// light. The hook (useContext) always runs before the throw, so the call order
// is stable.
export function useSiteMode() {
  try {
    return useTheme().resolvedTheme;
  } catch {
    return 'light' as const;
  }
}

// The measured width and height of every button inside the same parent, as an
// aria-hidden readout, so a "square" claim is a measured one. Put it last in
// the container that holds the buttons; `names` labels them in DOM order. Docs
// scaffolding: the buttons above it are plain components.
export function BoxReadout({ names }: { names: readonly string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [lines, setLines] = useState<string[]>([]);
  const key = names.join('|');
  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return undefined;
    const labels = key.split('|');
    const buttons = Array.from(parent.querySelectorAll('button'));
    const round = (value: number) => Math.round(value * 100) / 100;
    const measure = () => {
      setLines(
        buttons.map((button, index) => {
          const rect = button.getBoundingClientRect();
          return `${labels[index] ?? index}: ${round(rect.width)} x ${round(rect.height)}px`;
        }),
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    buttons.forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [key]);
  return (
    <p ref={ref} className={styles.readout} aria-hidden="true">
      {lines.map((line) => (
        <span key={line.split(':')[0]}>{line}</span>
      ))}
    </p>
  );
}
