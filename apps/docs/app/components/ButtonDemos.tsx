'use client';

// Live demos for button.mdx. A client module: the demos hold state, refs and
// handlers. The server-rendered counterpart (a Button with no onAction and no
// state, rendered in a Server Component) is ButtonServerDemos.tsx. The
// demo-source generator globs `app/components/*Demos.tsx`, so this file needs
// no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the Button API lives above the demos
// and is not shown in a Code tab: `useAnnouncerText` and `useSiteMode` (in
// ButtonDemoHelpers.tsx; the first reads the real global announcer region so a
// sighted reader can see what a screen reader would be told), `useSizeRange`
// and `MeasuredButton` (measured readouts) and the layout styles. Every other
// prop, value and handler is in the demo's own source.

import { Button, Group, Stack, Text, ThemeProvider, type ButtonProps } from '@panux-ui/react';
import NextLink from 'next/link';
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useAnnouncerText, useSiteMode } from './ButtonDemoHelpers';
import { Example } from './Example';
import styles from './ButtonDemos.module.css';

type ButtonState = NonNullable<ButtonProps['state']>;

// Tracks the smallest and largest rendered size an element has had since it
// mounted, so "no jump" is a measured claim: min and max stay equal.
function useSizeRange(axis: 'width' | 'height') {
  const ref = useRef<HTMLButtonElement>(null);
  const [range, setRange] = useState<[number, number] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const value = Math.round(rect[axis] * 100) / 100;
      setRange((previous) =>
        previous === null
          ? [value, value]
          : [Math.min(previous[0], value), Math.max(previous[1], value)],
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [axis]);
  const text =
    range === null
      ? ''
      : range[0] === range[1]
        ? `${range[0]}px`
        : `${range[0]}px to ${range[1]}px`;
  return { ref, text };
}

function MeasuredButton({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const { ref, text } = useSizeRange('height');
  return (
    <div className={styles.measured}>
      <Button ref={ref} size={size}>
        {size}
      </Button>
      <span data-testid={`button-height-${size}`}>{text}</span>
    </div>
  );
}

export function ButtonUsageExample() {
  return (
    <Example>
      <Button>Save changes</Button>
    </Example>
  );
}

export function ButtonSizesExample() {
  return (
    <Example>
      <Group wrap>
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">Large</Button>
      </Group>
    </Example>
  );
}

export function ButtonVariantsExample() {
  return (
    <Example>
      <Group wrap>
        <Button variant="solid">Solid</Button>
        <Button variant="subtle">Subtle</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
      </Group>
    </Example>
  );
}

export function ButtonColorsExample() {
  const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
  const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
  return (
    <Example>
      <div className={styles.colorWrap}>
        <div className={styles.colorGrid}>
          <span className={styles.colorHead} />
          {colorSchemes.map((colorScheme) => (
            <Text key={colorScheme} size="sm" colorScheme="muted" className={styles.colorHead}>
              {colorScheme}
            </Text>
          ))}
          {variants.map((variant) => (
            <Fragment key={variant}>
              <Text size="sm" colorScheme="muted" className={styles.colorRowLabel}>
                {variant}
              </Text>
              {colorSchemes.map((colorScheme) => (
                <div key={colorScheme} className={styles.colorCell} data-scheme={colorScheme}>
                  <Button size="sm" variant={variant} colorScheme={colorScheme}>
                    Button
                  </Button>
                </div>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function ButtonRadiusExample() {
  return (
    <Example>
      <Group wrap>
        <Button radius="none">none</Button>
        <Button radius="sm">sm</Button>
        <Button radius="md">md</Button>
        <Button radius="lg">lg</Button>
        <Button radius="full">full</Button>
      </Group>
    </Example>
  );
}

export function ButtonWithIconExample() {
  const plus = (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
  const arrow = (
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
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
  return (
    <Example>
      <Stack gap="md">
        <Group wrap>
          <Button>{plus} Add item</Button>
          <Button variant="outline">Continue {arrow}</Button>
          <Button variant="subtle">
            {plus} Add and continue {arrow}
          </Button>
        </Group>
        <div dir="rtl">
          <Group wrap>
            <Button>{plus} Add item</Button>
            <Button variant="outline">Continue {arrow}</Button>
            <Button variant="subtle">
              {plus} Add and continue {arrow}
            </Button>
          </Group>
        </div>
      </Stack>
    </Example>
  );
}

export function ButtonDisabledExample() {
  const [clicks, setClicks] = useState(0);
  return (
    <Example>
      <Stack gap="md">
        <Group wrap>
          <Button disabled>Solid</Button>
          <Button variant="subtle" disabled>
            Subtle
          </Button>
          <Button variant="outline" disabled>
            Outline
          </Button>
          <Button variant="ghost" disabled>
            Ghost
          </Button>
        </Group>
        <div className={styles.cell}>
          <Button asChild disabled>
            <a href="/docs/components/button" onClick={() => setClicks(clicks + 1)}>
              Disabled link
            </a>
          </Button>
          <Text as="p" size="sm" colorScheme="muted">
            The link stays focusable and navigation is prevented, but its own onClick still ran{' '}
            {clicks} {clicks === 1 ? 'time' : 'times'}.
          </Text>
        </div>
      </Stack>
    </Example>
  );
}

export function ButtonLifecycleExample() {
  const states = ['idle', 'pending', 'success', 'error'] as const;
  return (
    <Example>
      <Group wrap align="start" gap="lg">
        {states.map((state) => (
          <div key={state} className={styles.cell}>
            <Text size="sm" colorScheme="muted">
              state=&quot;{state}&quot;
            </Text>
            <Button state={state} pendingLabel="Saving" successLabel="Saved" errorLabel="Not saved">
              Save
            </Button>
          </div>
        ))}
      </Group>
    </Example>
  );
}

export function ButtonAsyncActionExample() {
  const announced = useAnnouncerText();
  const [saveState, setSaveState] = useState<ButtonState>('idle');
  const [sendState, setSendState] = useState<ButtonState>('idle');
  const save = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
  const send = () =>
    new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Network error')), 1200));
  return (
    <Example>
      <Stack gap="md">
        <Group wrap align="start" gap="lg">
          <div className={styles.cell}>
            <Button
              onAction={save}
              onStateChange={setSaveState}
              pendingLabel="Saving draft"
              successLabel="Draft saved"
              errorLabel="Save failed"
            >
              Save draft
            </Button>
            <Text size="sm" colorScheme="muted">
              resolves after 1.2 s, state: {saveState}
            </Text>
          </div>
          <div className={styles.cell}>
            <Button
              colorScheme="danger"
              variant="outline"
              onAction={send}
              onStateChange={setSendState}
              pendingLabel="Sending"
              successLabel="Sent"
              errorLabel="Send failed"
            >
              Send report
            </Button>
            <Text size="sm" colorScheme="muted">
              rejects after 1.2 s, state: {sendState}
            </Text>
          </div>
        </Group>
        <Text as="p" size="sm" aria-hidden="true">
          Announcer region holds: {announced === '' ? '(empty)' : `"${announced}"`}
        </Text>
      </Stack>
    </Example>
  );
}

export function ButtonReservedWidthExample() {
  const short = useSizeRange('width');
  const long = useSizeRange('width');
  const longLabel = useSizeRange('width');
  const run = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
  return (
    <Example>
      <Group wrap align="start" gap="lg">
        <div className={styles.cell}>
          <Button
            ref={short.ref}
            onAction={run}
            pendingLabel="Working"
            successLabel="Done"
            errorLabel="Failed"
          >
            Go
          </Button>
          <Text size="sm" colorScheme="muted">
            width: {short.text}
          </Text>
        </div>
        <div className={styles.cell}>
          <Button
            ref={long.ref}
            onAction={run}
            pendingLabel="Uploading attachments"
            successLabel="Uploaded"
            errorLabel="Upload failed"
          >
            Upload
          </Button>
          <Text size="sm" colorScheme="muted">
            width: {long.text}
          </Text>
        </div>
        <div className={styles.cell}>
          <Button
            ref={longLabel.ref}
            onAction={run}
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Failed"
          >
            Save all open documents
          </Button>
          <Text size="sm" colorScheme="muted">
            width: {longLabel.text}
          </Text>
        </div>
      </Group>
    </Example>
  );
}

export function ButtonGroupedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Group wrap>
          <Button variant="ghost" colorScheme="neutral">
            Cancel
          </Button>
          <Button variant="outline">Save draft</Button>
          <Button>Publish</Button>
        </Group>
        <Group wrap gap="lg">
          <Button size="sm" variant="subtle" colorScheme="neutral">
            Previous
          </Button>
          <Button size="sm" variant="subtle" colorScheme="neutral">
            Next
          </Button>
        </Group>
      </Stack>
    </Example>
  );
}

export function ButtonControlledUncontrolledExample() {
  const [state, setState] = useState<ButtonState>('idle');
  const run = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
  return (
    <Example>
      <Stack gap="md">
        <Group wrap align="start" gap="lg">
          <div className={styles.cell}>
            <Text size="sm" colorScheme="muted">
              Uncontrolled: onAction drives the state
            </Text>
            <Button onAction={run} pendingLabel="Saving" successLabel="Saved" errorLabel="Failed">
              Save
            </Button>
          </div>
          <div className={styles.cell}>
            <Text size="sm" colorScheme="muted">
              Controlled: state is &quot;{state}&quot;
            </Text>
            <Button
              state={state}
              onStateChange={setState}
              onAction={run}
              pendingLabel="Saving"
              successLabel="Saved"
              errorLabel="Failed"
            >
              Save
            </Button>
          </div>
        </Group>
        <Group wrap>
          {(['idle', 'pending', 'success', 'error'] as const).map((next) => (
            <Button
              key={next}
              size="sm"
              variant="outline"
              colorScheme="neutral"
              onClick={() => setState(next)}
            >
              Set {next}
            </Button>
          ))}
        </Group>
      </Stack>
    </Example>
  );
}

export function ButtonAsLinkExample() {
  return (
    <Example>
      <Group wrap>
        <Button asChild>
          <a href="/docs/components/link">Anchor child</a>
        </Button>
        <Button asChild variant="outline">
          <NextLink href="/docs/components/group">next/link child</NextLink>
        </Button>
      </Group>
    </Example>
  );
}

export function ButtonFormSubmitExample() {
  const [plainSubmits, setPlainSubmits] = useState(0);
  const [guardedSubmits, setGuardedSubmits] = useState(0);
  const send = () => new Promise<void>((resolve) => setTimeout(resolve, 1500));
  return (
    <Example>
      <Group wrap align="start" gap="lg">
        <form
          className={styles.cell}
          onSubmit={(event) => {
            event.preventDefault();
            setPlainSubmits(plainSubmits + 1);
          }}
        >
          <Text size="sm" colorScheme="muted">
            Without onAction
          </Text>
          <Button type="submit" variant="outline">
            Send
          </Button>
          <Text size="sm" colorScheme="muted">
            Submissions: {plainSubmits}
          </Text>
        </form>
        <form
          className={styles.cell}
          onSubmit={(event) => {
            event.preventDefault();
            setGuardedSubmits(guardedSubmits + 1);
          }}
        >
          <Text size="sm" colorScheme="muted">
            With onAction
          </Text>
          <Button type="submit" onAction={send} pendingLabel="Sending" successLabel="Sent">
            Send
          </Button>
          <Text size="sm" colorScheme="muted">
            Submissions: {guardedSubmits}
          </Text>
        </form>
      </Group>
    </Example>
  );
}

export function ButtonDensityExample() {
  const theme = useSiteMode();
  return (
    <Example>
      <div className={styles.densityRow}>
        <ThemeProvider theme={theme} density="compact" className={styles.surface}>
          <p className={styles.densityTitle}>compact</p>
          <MeasuredButton size="sm" />
          <MeasuredButton size="md" />
          <MeasuredButton size="lg" />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="comfortable" className={styles.surface}>
          <p className={styles.densityTitle}>comfortable</p>
          <MeasuredButton size="sm" />
          <MeasuredButton size="md" />
          <MeasuredButton size="lg" />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="spacious" className={styles.surface}>
          <p className={styles.densityTitle}>spacious</p>
          <MeasuredButton size="sm" />
          <MeasuredButton size="md" />
          <MeasuredButton size="lg" />
        </ThemeProvider>
      </div>
    </Example>
  );
}

export function ButtonCompositionExample() {
  const [saved, setSaved] = useState(0);
  const save = () => new Promise<void>((resolve) => setTimeout(resolve, 1000));
  return (
    <Example>
      <form
        className={styles.field}
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(saved + 1);
        }}
      >
        <label htmlFor="button-composition-email">
          <Text size="sm">Email for receipts</Text>
        </label>
        <input
          id="button-composition-email"
          className={styles.input}
          type="email"
          defaultValue="ada@example.com"
        />
        <Group wrap>
          <Button type="reset" variant="ghost" colorScheme="neutral">
            Reset
          </Button>
          <Button type="submit" onAction={save} pendingLabel="Saving" successLabel="Saved">
            Save email
          </Button>
        </Group>
        <Text size="sm" colorScheme="muted">
          Form submissions: {saved}
        </Text>
      </form>
    </Example>
  );
}

export function ButtonClassNameStylingExample() {
  return (
    <Example>
      <Button className={styles.shout}>className override</Button>
    </Example>
  );
}

export function ButtonStylingExample() {
  return (
    <Example>
      <Group wrap>
        <Button
          style={
            {
              '--panux-button-radius': 'var(--panux-radius-full)',
              '--panux-button-padding-inline': 'var(--panux-space-8)',
            } as CSSProperties
          }
        >
          Wider and rounder
        </Button>
        <Button
          variant="outline"
          style={
            {
              '--panux-button-fg': 'var(--panux-danger-text)',
              '--panux-button-border-color': 'var(--panux-danger-solid)',
              '--panux-button-bg-hover': 'var(--panux-danger-bg)',
            } as CSSProperties
          }
        >
          Custom colors
        </Button>
      </Group>
    </Example>
  );
}
