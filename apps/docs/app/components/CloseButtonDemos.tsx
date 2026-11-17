'use client';

// Live demos for close-button.mdx. A client module: the demos hold state, refs
// and handlers. The demo-source generator globs `app/components/*Demos.tsx`, so
// this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the CloseButton API lives in
// ButtonDemoHelpers.tsx (`AnnouncerReadout`, `BoxReadout`, `useSiteMode`) and in
// the layout styles; the Code tab shows only the name where a demo calls one.
// Every other prop, value and handler is in the demo's own source, so the demos
// for the style axes, the lifecycle and Disabled paste into a consumer project
// with the imports from the page.

import {
  Button,
  CloseButton,
  Group,
  Stack,
  Text,
  ThemeProvider,
  type CloseButtonProps,
} from '@panux-ui/react';
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnnouncerReadout, BoxReadout, useSiteMode } from './ButtonDemoHelpers';
import buttonStyles from './ButtonDemos.module.css';
import styles from './IconButtonDemos.module.css';
import { Example } from './Example';

export function CloseButtonUsageExample() {
  return (
    <Example>
      <CloseButton label="Close" />
    </Example>
  );
}

export function CloseButtonSizesExample() {
  return (
    <Example>
      <Group wrap>
        <CloseButton size="sm" label="Close (small)" />
        <CloseButton size="md" label="Close (medium)" />
        <CloseButton size="lg" label="Close (large)" />
      </Group>
    </Example>
  );
}

export function CloseButtonVariantsExample() {
  return (
    <Example>
      <Group wrap>
        <CloseButton variant="solid" label="Close (solid)" />
        <CloseButton variant="subtle" label="Close (subtle)" />
        <CloseButton variant="outline" label="Close (outline)" />
        <CloseButton variant="ghost" label="Close (ghost, the default)" />
      </Group>
    </Example>
  );
}

export function CloseButtonColorsExample() {
  const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
  const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <div className={buttonStyles.colorWrap}>
        <div className={buttonStyles.colorGrid}>
          <span className={buttonStyles.colorHead} />
          {colorSchemes.map((colorScheme) => (
            <Text key={colorScheme} size="sm" colorScheme="muted" className={buttonStyles.colorHead}>
              {colorScheme}
            </Text>
          ))}
          {variants.map((variant) => (
            <Fragment key={variant}>
              <Text size="sm" colorScheme="muted" className={buttonStyles.colorRowLabel}>
                {variant}
              </Text>
              {colorSchemes.map((colorScheme) => (
                <div key={colorScheme} className={buttonStyles.colorCell} data-scheme={colorScheme}>
                  <CloseButton
                    size="sm"
                    variant={variant}
                    colorScheme={colorScheme}
                    label={`Close (${variant}, ${colorScheme})`}
                  />
                </div>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function CloseButtonRadiusExample() {
  return (
    <Example>
      <Group wrap>
        <CloseButton radius="none" label="Close (none)" />
        <CloseButton radius="sm" label="Close (sm)" />
        <CloseButton radius="md" label="Close (md)" />
        <CloseButton radius="lg" label="Close (lg)" />
        <CloseButton radius="full" label="Close (full)" />
      </Group>
    </Example>
  );
}

export function CloseButtonDisabledExample() {
  return (
    <Example>
      <Group wrap>
        <CloseButton disabled variant="solid" label="Close (solid)" />
        <CloseButton disabled variant="subtle" label="Close (subtle)" />
        <CloseButton disabled variant="outline" label="Close (outline)" />
        <CloseButton disabled label="Close (ghost)" />
      </Group>
    </Example>
  );
}

export function CloseButtonCustomGlyphExample() {
  return (
    <Example>
      <Group wrap>
        <CloseButton label="Collapse panel" variant="outline">
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M4 10l4-4 4 4" />
          </svg>
        </CloseButton>
        <CloseButton label="Clear search" variant="subtle">
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="8" cy="8" r="5.5" />
            <path d="M6 6l4 4M10 6l-4 4" />
          </svg>
        </CloseButton>
      </Group>
    </Example>
  );
}

export function CloseButtonLifecycleExample() {
  const states = ['idle', 'pending', 'success', 'error'] as const;
  return (
    <Example>
      <Group wrap align="start" gap="lg">
        {states.map((state) => (
          <div key={state} className={buttonStyles.cell}>
            <Text size="sm" colorScheme="muted">
              state=&quot;{state}&quot;
            </Text>
            <CloseButton
              state={state}
              label="Dismiss notice"
              pendingLabel="Dismissing notice"
              successLabel="Dismissed notice"
              errorLabel="Could not dismiss notice"
            />
          </div>
        ))}
      </Group>
    </Example>
  );
}

export function CloseButtonAsyncActionExample() {
  const [state, setState] = useState<NonNullable<CloseButtonProps['state']>>('idle');
  const dismiss = () =>
    new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Network error')), 1200));
  const dismissOk = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
  const [okState, setOkState] = useState<NonNullable<CloseButtonProps['state']>>('idle');
  return (
    <Example>
      <Stack gap="md">
        <Group wrap align="start" gap="lg">
          <div className={buttonStyles.cell}>
            <CloseButton
              label="Dismiss notice"
              onAction={dismissOk}
              onStateChange={setOkState}
              pendingLabel="Dismissing notice"
              successLabel="Notice dismissed"
              errorLabel="Could not dismiss notice"
            />
            <Text size="sm" colorScheme="muted">
              resolves after 1.2 s, state: {okState}
            </Text>
          </div>
          <div className={buttonStyles.cell}>
            <CloseButton
              label="Dismiss alert"
              variant="outline"
              colorScheme="danger"
              onAction={dismiss}
              onStateChange={setState}
              pendingLabel="Dismissing alert"
              successLabel="Alert dismissed"
              errorLabel="Could not dismiss alert"
            />
            <Text size="sm" colorScheme="muted">
              rejects after 1.2 s, state: {state}
            </Text>
          </div>
        </Group>
        <AnnouncerReadout />
      </Stack>
    </Example>
  );
}

export function CloseButtonDismissiblePanelExample() {
  const [open, setOpen] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  // The button the user pressed is about to leave the page, so the page moves
  // focus: to the restore button on close, back to the close button on re-open.
  // Nothing moves on the first render.
  useEffect(() => {
    if (!moved.current) return;
    (open ? closeRef : restoreRef).current?.focus();
  }, [open]);
  return (
    <Example>
      {open ? (
        <section className={styles.panel} aria-label="Release notice">
          <h4 className={styles.panelTitle}>Version 2.0 is out</h4>
          <p className={styles.panelBody}>Read the migration notes before you update.</p>
          <CloseButton
            ref={closeRef}
            className={styles.panelClose}
            size="sm"
            label="Dismiss release notice"
            onClick={() => {
              moved.current = true;
              setOpen(false);
            }}
          />
        </section>
      ) : (
        <Stack gap="sm">
          <Text size="sm" colorScheme="muted">
            The notice is dismissed. Focus was moved here by the page, not by the button.
          </Text>
          <Group>
            <Button
              ref={restoreRef}
              variant="outline"
              size="sm"
              onClick={() => {
                moved.current = true;
                setOpen(true);
              }}
            >
              Show the notice again
            </Button>
          </Group>
        </Stack>
      )}
    </Example>
  );
}

export function CloseButtonDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={buttonStyles.densityRow}>
        <ThemeProvider theme={theme} density="compact" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>compact</p>
          <Group>
            <CloseButton size="sm" label="Close (small, compact)" />
            <CloseButton size="md" label="Close (medium, compact)" />
            <CloseButton size="lg" label="Close (large, compact)" />
          </Group>
          <BoxReadout names={['sm', 'md', 'lg']} />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="comfortable" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>comfortable</p>
          <Group>
            <CloseButton size="sm" label="Close (small, comfortable)" />
            <CloseButton size="md" label="Close (medium, comfortable)" />
            <CloseButton size="lg" label="Close (large, comfortable)" />
          </Group>
          <BoxReadout names={['sm', 'md', 'lg']} />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="spacious" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>spacious</p>
          <Group>
            <CloseButton size="sm" label="Close (small, spacious)" />
            <CloseButton size="md" label="Close (medium, spacious)" />
            <CloseButton size="lg" label="Close (large, spacious)" />
          </Group>
          <BoxReadout names={['sm', 'md', 'lg']} />
        </ThemeProvider>
      </div>
    </Example>
  );
}

export function CloseButtonCompositionExample() {
  const all = ['Design', 'Accessibility', 'Performance'];
  const [filters, setFilters] = useState(all);
  const listRef = useRef<HTMLUListElement>(null);
  const focusIndex = useRef<number | null>(null);
  // A removed row takes its button with it, so the page moves focus: to the
  // button that took its place (or the previous row's, when the last row was
  // removed), and to the list itself when no row is left. After a restore it
  // goes to the first row, because the Restore button disables itself.
  useEffect(() => {
    const index = focusIndex.current;
    if (index === null) return;
    focusIndex.current = null;
    const buttons = listRef.current?.querySelectorAll('button') ?? [];
    (buttons[Math.min(index, buttons.length - 1)] ?? listRef.current)?.focus();
  }, [filters]);
  return (
    <Example>
      <Stack gap="md">
        <ul ref={listRef} tabIndex={-1} className={styles.list} aria-label="Active filters">
          {filters.map((name) => (
            <li key={name} className={styles.row}>
              <span className={styles.rowName}>{name}</span>
              <CloseButton
                size="sm"
                label={`Remove filter ${name}`}
                onClick={() => {
                  focusIndex.current = filters.indexOf(name);
                  setFilters(filters.filter((item) => item !== name));
                }}
              />
            </li>
          ))}
        </ul>
        <Group wrap>
          <Button
            variant="outline"
            colorScheme="neutral"
            size="sm"
            disabled={filters.length === all.length}
            onClick={() => {
              focusIndex.current = 0;
              setFilters(all);
            }}
          >
            Restore filters
          </Button>
        </Group>
      </Stack>
    </Example>
  );
}

export function CloseButtonClassNameStylingExample() {
  return (
    <Example>
      <CloseButton className={styles.grow} variant="outline" label="Close" />
    </Example>
  );
}

export function CloseButtonStylingExample() {
  return (
    <Example>
      <Group wrap>
        <CloseButton
          label="Close (larger and rounder)"
          variant="subtle"
          style={
            {
              '--panux-button-height': 'calc(var(--panux-control-height-lg) * 1.5)',
              '--panux-button-radius': 'var(--panux-radius-full)',
            } as CSSProperties
          }
        />
        <CloseButton
          label="Close (custom colors)"
          variant="outline"
          style={
            {
              '--panux-button-fg': 'var(--panux-danger-text)',
              '--panux-button-border-color': 'var(--panux-danger-solid)',
              '--panux-button-bg-hover': 'var(--panux-danger-bg)',
            } as CSSProperties
          }
        />
      </Group>
    </Example>
  );
}
