'use client';

// Live demo for the Theming guide (theming/index.mdx). It is a client file
// because an uncontrolled ThemeProvider is a persisted store. The nested
// provider uses its OWN storage key (`panux-ui-theme-demo`), so it is
// independent of the docs site's controlled, `next-themes`-driven provider:
// choosing a mode here persists under that key and reloads with it, and it
// never touches the site's theme. The Density demo reuses that same key, so a
// mode picked in this demo also switches every density pane (they sync
// through the key). The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).

import { ThemeProvider, useTheme, type ThemePreference } from '@panux-ui/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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

// --- Density demo (theming/index.mdx §Density). The Button page has its own density demo; here the
// swatches are plain boxes sized from the real `--panux-control-height-*`
// tokens; the readout is each swatch's measured (computed) height, so what the
// page says is what the browser lays out.

const heightSizes = ['sm', 'md', 'lg'] as const;

function HeightSwatch({ size }: { size: (typeof heightSizes)[number] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setHeight(Math.round(el.getBoundingClientRect().height * 100) / 100);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={styles.swatch} data-size={size}>
      <span>{size}</span>
      <span data-testid={`height-${size}`}>{height === null ? '' : `${height}px`}</span>
    </div>
  );
}

function DensityPane({ title, children }: { title: string; children?: ReactNode }) {
  const titleId = useId();
  return (
    <div role="group" className={styles.densityPane} aria-labelledby={titleId}>
      <p id={titleId} className={styles.densityTitle}>
        {title}
      </p>
      {heightSizes.map((size) => (
        <HeightSwatch key={size} size={size} />
      ))}
      {children}
    </div>
  );
}

export function ThemeProviderDensityExample() {
  return (
    <Example>
      <div className={styles.densityRow}>
        <ThemeProvider
          storageKey="panux-ui-theme-demo"
          density="compact"
          className={styles.surface}
        >
          <DensityPane title="compact" />
        </ThemeProvider>
        <ThemeProvider
          storageKey="panux-ui-theme-demo"
          density="comfortable"
          className={styles.surface}
        >
          <DensityPane title="comfortable" />
        </ThemeProvider>
        <ThemeProvider
          storageKey="panux-ui-theme-demo"
          density="spacious"
          className={styles.surface}
        >
          <DensityPane title="spacious" />
        </ThemeProvider>
        <ThemeProvider
          storageKey="panux-ui-theme-demo"
          density="compact"
          className={styles.surface}
        >
          <ThemeProvider storageKey="panux-ui-theme-demo" className={styles.nested}>
            <DensityPane title="nested, no density (inherits compact)" />
          </ThemeProvider>
        </ThemeProvider>
      </div>
    </Example>
  );
}
