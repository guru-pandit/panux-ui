'use client';

// Live demos for the Context page (theming/context.mdx): what the library adapts
// to without a prop. Density, direction and the three themes are real: each pane is
// a nested ThemeProvider (or a `dir` attribute) around the real components, and the
// readouts are measured from the browser. The coarse-pointer and reduced-motion
// panes are SIMULATIONS and say so on the page and in the pane: a browser cannot be
// told to report a touch screen or a motion preference from a page, so the pane sets
// the one token that the media query would set (`--panux-target-min`,
// `--panux-duration-normal`) by hand. Forced colors is not demoed at all (the page
// states it as a note). The demo-source generator globs `app/components/*Demos.tsx`,
// so this file needs no extra registration.
//
// Docs scaffolding that is not part of the library API: `useSiteMode` (the docs
// site's own mode, so panes follow it), `MeasuredHeight` (a measured readout) and
// the pane layout styles.

import { Blockquote } from '@panux-ui/react/blockquote';
import { Button } from '@panux-ui/react/button';
import { Input } from '@panux-ui/react/input';
import { ThemeProvider } from '@panux-ui/react/theme-provider';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import styles from './ContextDemos.module.css';

// The rendered height of the button in the same pane, as an aria-hidden
// readout, so a height claim is a measured one. Docs scaffolding.
function MeasuredHeight({ label }: { label: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const target = ref.current?.parentElement?.querySelector('button');
    if (!target) return undefined;
    const measure = () => setHeight(Math.round(target.getBoundingClientRect().height * 100) / 100);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return (
    <p ref={ref} className={styles.readout} aria-hidden="true">
      {label}: {height === null ? '' : `${height}px`}
    </p>
  );
}

// A titled pane: a group named by its title.
function Pane({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className={styles.pane}>
      <p className={styles.paneTitle} aria-hidden="true">
        {title}
      </p>
      {children}
    </div>
  );
}

export function ContextDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.row}>
        <ThemeProvider theme={theme} density="compact" className={styles.surface}>
          <Pane title="compact">
            <Button>Save</Button>
            <Input aria-label="Name, compact" defaultValue="Ada" />
            <MeasuredHeight label="height" />
          </Pane>
        </ThemeProvider>
        <ThemeProvider theme={theme} density="comfortable" className={styles.surface}>
          <Pane title="comfortable">
            <Button>Save</Button>
            <Input aria-label="Name, comfortable" defaultValue="Ada" />
            <MeasuredHeight label="height" />
          </Pane>
        </ThemeProvider>
        <ThemeProvider theme={theme} density="spacious" className={styles.surface}>
          <Pane title="spacious">
            <Button>Save</Button>
            <Input aria-label="Name, spacious" defaultValue="Ada" />
            <MeasuredHeight label="height" />
          </Pane>
        </ThemeProvider>
      </div>
    </Example>
  );
}

// `--panux-target-min` is 24px, and 44px under `@media (pointer: coarse)`. The right
// pane sets the coarse value by hand: a SIMULATION, because a page cannot make the
// browser report a touch screen. The small button's own height is 32px, under 44px.
const coarseTargetMin = { '--panux-target-min': 'max(44px, 2.75rem)' } as CSSProperties;

export function ContextCoarsePointerExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.row}>
        <ThemeProvider theme={theme} className={styles.surface}>
          <Pane title="fine pointer (the default)">
            <Button size="sm">Small button</Button>
            <MeasuredHeight label="height" />
          </Pane>
        </ThemeProvider>
        <ThemeProvider theme={theme} className={styles.surface} style={coarseTargetMin}>
          <Pane title="coarse pointer (simulated)">
            <Button size="sm">Small button</Button>
            <MeasuredHeight label="height" />
          </Pane>
        </ThemeProvider>
      </div>
    </Example>
  );
}

export function ContextDirectionExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.row}>
        <ThemeProvider theme={theme} dir="ltr" className={styles.surface}>
          <Pane title="left to right">
            <Blockquote.Root>
              <Blockquote.Content>
                <p>
                  <bdi>The rule sits on the start edge.</bdi>
                </p>
              </Blockquote.Content>
              <Blockquote.Caption>Field notes</Blockquote.Caption>
            </Blockquote.Root>
            <Input aria-label="Search, left to right" placeholder="Search" />
            <Button>Go</Button>
          </Pane>
        </ThemeProvider>
        <ThemeProvider theme={theme} dir="rtl" className={styles.surface}>
          <Pane title="right to left">
            <Blockquote.Root>
              <Blockquote.Content>
                <p>
                  <bdi>The rule sits on the start edge.</bdi>
                </p>
              </Blockquote.Content>
              <Blockquote.Caption>Field notes</Blockquote.Caption>
            </Blockquote.Root>
            <Input aria-label="Search, right to left" placeholder="Search" />
            <Button>Go</Button>
          </Pane>
        </ThemeProvider>
      </div>
    </Example>
  );
}

export function ContextThemesExample() {
  return (
    <Example>
      <div className={styles.row}>
        <ThemeProvider theme="light" className={styles.surface}>
          <Pane title="light">
            <Button>Primary</Button>
            <Button variant="outline">Outline</Button>
            <Input aria-label="Name, light" defaultValue="Ada" />
          </Pane>
        </ThemeProvider>
        <ThemeProvider theme="dark" className={styles.surface}>
          <Pane title="dark">
            <Button>Primary</Button>
            <Button variant="outline">Outline</Button>
            <Input aria-label="Name, dark" defaultValue="Ada" />
          </Pane>
        </ThemeProvider>
        <ThemeProvider theme="contrast" className={styles.surface}>
          <Pane title="contrast">
            <Button>Primary</Button>
            <Button variant="outline">Outline</Button>
            <Input aria-label="Name, contrast" defaultValue="Ada" />
          </Pane>
        </ThemeProvider>
      </div>
    </Example>
  );
}

// `--panux-duration-normal` is 200ms and `0.01ms` under `@media (prefers-reduced-motion:
// reduce)`. The right pane sets the reduced value by hand: a SIMULATION. On a device
// that really asks for reduced motion, both panes already move at once.
const reducedMotionDuration = { '--panux-duration-normal': '0.01ms' } as CSSProperties;

export function ContextMotionExample() {
  const [moved, setMoved] = useState(false);
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.motion}>
        <Button variant="outline" aria-pressed={moved} onClick={() => setMoved((value) => !value)}>
          Move both squares
        </Button>
        <div className={styles.row}>
          <ThemeProvider theme={theme} className={styles.surface}>
            <Pane title="motion allowed (the default)">
              <div className={styles.track}>
                <div className={styles.square} data-moved={moved ? '' : undefined} />
              </div>
            </Pane>
          </ThemeProvider>
          <ThemeProvider theme={theme} className={styles.surface} style={reducedMotionDuration}>
            <Pane title="reduced motion (simulated)">
              <div className={styles.track}>
                <div className={styles.square} data-moved={moved ? '' : undefined} />
              </div>
            </Pane>
          </ThemeProvider>
        </div>
      </div>
    </Example>
  );
}
