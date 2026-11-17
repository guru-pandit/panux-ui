'use client';

// Live demos for icon-button.mdx. A client module: the demos hold state and
// handlers. The demo-source generator globs `app/components/*Demos.tsx`, so this
// file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Docs scaffolding that is not part of the IconButton API lives in
// ButtonDemoHelpers.tsx (`AnnouncerReadout`, `BoxReadout`, `useSiteMode`) and in
// the layout styles; the Code tab shows only the name where a demo calls one.
// Every other prop, value and handler is in the demo's own source, so the demos
// for the style axes, the lifecycle, As Link and Disabled paste into a consumer
// project with the imports from the page. The icons are inline SVGs drawn with
// strokes, declared inside each demo so its Code tab is complete.

import {
  Group,
  IconButton,
  Stack,
  Text,
  ThemeProvider,
  type IconButtonProps,
} from '@panux-ui/react';
import { Fragment, useState, type CSSProperties } from 'react';
import { AnnouncerReadout, BoxReadout, useSiteMode } from './ButtonDemoHelpers';
import buttonStyles from './ButtonDemos.module.css';
import styles from './IconButtonDemos.module.css';
import { Example } from './Example';

export function IconButtonUsageExample() {
  return (
    <Example>
      <IconButton label="Add item">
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
      </IconButton>
    </Example>
  );
}

export function IconButtonSizesExample() {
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
  return (
    <Example>
      <Group wrap>
        <IconButton size="sm" label="Add item (small)">
          {plus}
        </IconButton>
        <IconButton size="md" label="Add item (medium)">
          {plus}
        </IconButton>
        <IconButton size="lg" label="Add item (large)">
          {plus}
        </IconButton>
      </Group>
    </Example>
  );
}

export function IconButtonVariantsExample() {
  const heart = (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.9a2.9 2.9 0 0 1 5.5 1.3C13.5 10 8 13.5 8 13.5Z" />
    </svg>
  );
  return (
    <Example>
      <Group wrap>
        <IconButton variant="solid" label="Favorite (solid)">
          {heart}
        </IconButton>
        <IconButton variant="subtle" label="Favorite (subtle)">
          {heart}
        </IconButton>
        <IconButton variant="outline" label="Favorite (outline)">
          {heart}
        </IconButton>
        <IconButton variant="ghost" label="Favorite (ghost)">
          {heart}
        </IconButton>
      </Group>
    </Example>
  );
}

export function IconButtonColorsExample() {
  const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
  const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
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
                  <IconButton
                    size="sm"
                    variant={variant}
                    colorScheme={colorScheme}
                    label={`Add item (${variant}, ${colorScheme})`}
                  >
                    {plus}
                  </IconButton>
                </div>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </Example>
  );
}

export function IconButtonRadiusExample() {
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
  return (
    <Example>
      <Group wrap>
        <IconButton radius="none" label="Add item (none)">
          {plus}
        </IconButton>
        <IconButton radius="sm" label="Add item (sm)">
          {plus}
        </IconButton>
        <IconButton radius="md" label="Add item (md)">
          {plus}
        </IconButton>
        <IconButton radius="lg" label="Add item (lg)">
          {plus}
        </IconButton>
        <IconButton radius="full" label="Add item (full)">
          {plus}
        </IconButton>
      </Group>
    </Example>
  );
}

export function IconButtonDisabledExample() {
  const trash = (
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
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8h5.8l.6-8M7 7v3.5M9 7v3.5" />
    </svg>
  );
  return (
    <Example>
      <Group wrap>
        <IconButton disabled label="Delete (solid)">
          {trash}
        </IconButton>
        <IconButton disabled variant="subtle" label="Delete (subtle)">
          {trash}
        </IconButton>
        <IconButton disabled variant="outline" label="Delete (outline)">
          {trash}
        </IconButton>
        <IconButton disabled variant="ghost" label="Delete (ghost)">
          {trash}
        </IconButton>
      </Group>
    </Example>
  );
}

export function IconButtonLifecycleExample() {
  const states = ['idle', 'pending', 'success', 'error'] as const;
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
  return (
    <Example>
      <Group wrap align="start" gap="lg">
        {states.map((state) => (
          <div key={state} className={buttonStyles.cell}>
            <Text size="sm" colorScheme="muted">
              state=&quot;{state}&quot;
            </Text>
            <IconButton
              state={state}
              label="Add item"
              pendingLabel="Adding item"
              successLabel="Added item"
              errorLabel="Could not add item"
            >
              {plus}
            </IconButton>
          </div>
        ))}
      </Group>
    </Example>
  );
}

export function IconButtonAsyncActionExample() {
  const [addState, setAddState] = useState<NonNullable<IconButtonProps['state']>>('idle');
  const [removeState, setRemoveState] = useState<NonNullable<IconButtonProps['state']>>('idle');
  const add = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
  const remove = () =>
    new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Network error')), 1200));
  return (
    <Example>
      <Stack gap="md">
        <Group wrap align="start" gap="lg">
          <div className={buttonStyles.cell}>
            <IconButton
              label="Add to list"
              onAction={add}
              onStateChange={setAddState}
              pendingLabel="Adding to list"
              successLabel="Added to list"
              errorLabel="Could not add to list"
            >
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
            </IconButton>
            <Text size="sm" colorScheme="muted">
              resolves after 1.2 s, state: {addState}
            </Text>
          </div>
          <div className={buttonStyles.cell}>
            <IconButton
              label="Delete report"
              colorScheme="danger"
              variant="outline"
              onAction={remove}
              onStateChange={setRemoveState}
              pendingLabel="Deleting report"
              successLabel="Report deleted"
              errorLabel="Could not delete report"
            >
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
                <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8h5.8l.6-8M7 7v3.5M9 7v3.5" />
              </svg>
            </IconButton>
            <Text size="sm" colorScheme="muted">
              rejects after 1.2 s, state: {removeState}
            </Text>
          </div>
        </Group>
        <AnnouncerReadout />
      </Stack>
    </Example>
  );
}

export function IconButtonAsLinkExample() {
  return (
    <Example>
      <Group wrap>
        <IconButton asChild label="Read the Button docs" variant="outline">
          <a href="/docs/components/button">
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
          </a>
        </IconButton>
      </Group>
    </Example>
  );
}

export function IconButtonGroupedExample() {
  const [zoom, setZoom] = useState(100);
  return (
    <Example>
      <Stack gap="md">
        <Group role="group" aria-label="Zoom" gap="sm">
          <IconButton
            variant="outline"
            colorScheme="neutral"
            label="Zoom out"
            disabled={zoom <= 50}
            onClick={() => setZoom(zoom - 25)}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M3 8h10" />
            </svg>
          </IconButton>
          <IconButton
            variant="outline"
            colorScheme="neutral"
            label="Zoom in"
            disabled={zoom >= 200}
            onClick={() => setZoom(zoom + 25)}
          >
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
          </IconButton>
          <IconButton
            variant="ghost"
            colorScheme="neutral"
            label="Reset zoom"
            onClick={() => setZoom(100)}
          >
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
              <path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3" />
            </svg>
          </IconButton>
        </Group>
        <Text size="sm" colorScheme="muted">
          Zoom: {zoom}%
        </Text>
      </Stack>
    </Example>
  );
}

export function IconButtonDensityExample() {
  const theme = useSiteMode();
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
  return (
    <Example>
      <div className={buttonStyles.densityRow}>
        <ThemeProvider theme={theme} density="compact" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>compact</p>
          <Group>
            <IconButton size="sm" label="Add item (small, compact)">
              {plus}
            </IconButton>
            <IconButton size="md" label="Add item (medium, compact)">
              {plus}
            </IconButton>
            <IconButton size="lg" label="Add item (large, compact)">
              {plus}
            </IconButton>
          </Group>
          <BoxReadout names={['sm', 'md', 'lg']} />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="comfortable" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>comfortable</p>
          <Group>
            <IconButton size="sm" label="Add item (small, comfortable)">
              {plus}
            </IconButton>
            <IconButton size="md" label="Add item (medium, comfortable)">
              {plus}
            </IconButton>
            <IconButton size="lg" label="Add item (large, comfortable)">
              {plus}
            </IconButton>
          </Group>
          <BoxReadout names={['sm', 'md', 'lg']} />
        </ThemeProvider>
        <ThemeProvider theme={theme} density="spacious" className={buttonStyles.surface}>
          <p className={buttonStyles.densityTitle}>spacious</p>
          <Group>
            <IconButton size="sm" label="Add item (small, spacious)">
              {plus}
            </IconButton>
            <IconButton size="md" label="Add item (medium, spacious)">
              {plus}
            </IconButton>
            <IconButton size="lg" label="Add item (large, spacious)">
              {plus}
            </IconButton>
          </Group>
          <BoxReadout names={['sm', 'md', 'lg']} />
        </ThemeProvider>
      </div>
    </Example>
  );
}

export function IconButtonCompositionExample() {
  const [items, setItems] = useState(['Quarterly report', 'Onboarding checklist', 'Meeting notes']);
  const [liked, setLiked] = useState<string[]>([]);
  const removeItem = (name: string) =>
    new Promise<void>((resolve) =>
      setTimeout(() => {
        setItems((current) => current.filter((item) => item !== name));
        resolve();
      }, 700),
    );
  const toggleLiked = (name: string) =>
    setLiked((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );
  return (
    <Example>
      <Stack gap="md">
        <ul className={styles.list} aria-label="Documents">
          {items.map((name) => (
            <li key={name} className={styles.row}>
              <span className={styles.rowName}>{name}</span>
              <IconButton
                variant={liked.includes(name) ? 'subtle' : 'ghost'}
                colorScheme="neutral"
                label={`Favorite ${name}`}
                aria-pressed={liked.includes(name)}
                onClick={() => toggleLiked(name)}
              >
                <svg
                  viewBox="0 0 16 16"
                  fill={liked.includes(name) ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth={1.75}
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.9a2.9 2.9 0 0 1 5.5 1.3C13.5 10 8 13.5 8 13.5Z" />
                </svg>
              </IconButton>
              <IconButton
                variant="ghost"
                colorScheme="danger"
                label={`Delete ${name}`}
                onAction={() => removeItem(name)}
                pendingLabel={`Deleting ${name}`}
                successLabel={`${name} deleted`}
              >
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
                  <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8h5.8l.6-8M7 7v3.5M9 7v3.5" />
                </svg>
              </IconButton>
            </li>
          ))}
        </ul>
        <Text size="sm" colorScheme="muted">
          {items.length} of 3 documents, {liked.filter((name) => items.includes(name)).length}{' '}
          marked as favorites.
        </Text>
        <Group wrap>
          <IconButton
            variant="outline"
            colorScheme="neutral"
            size="sm"
            label="Restore deleted documents"
            disabled={items.length === 3}
            onClick={() => setItems(['Quarterly report', 'Onboarding checklist', 'Meeting notes'])}
          >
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
              <path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3" />
            </svg>
          </IconButton>
        </Group>
      </Stack>
    </Example>
  );
}

export function IconButtonClassNameStylingExample() {
  return (
    <Example>
      <IconButton className={styles.turn} variant="outline" label="Add item">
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
      </IconButton>
    </Example>
  );
}

export function IconButtonStylingExample() {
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
  return (
    <Example>
      <Group wrap>
        <IconButton
          label="Add item (larger and rounder)"
          style={
            {
              '--panux-button-height': 'calc(var(--panux-control-height-lg) * 1.5)',
              '--panux-button-radius': 'var(--panux-radius-full)',
            } as CSSProperties
          }
        >
          {plus}
        </IconButton>
        <IconButton
          label="Add item (custom colors)"
          variant="outline"
          style={
            {
              '--panux-button-fg': 'var(--panux-danger-text)',
              '--panux-button-border-color': 'var(--panux-danger-solid)',
              '--panux-button-bg-hover': 'var(--panux-danger-bg)',
            } as CSSProperties
          }
        >
          {plus}
        </IconButton>
      </Group>
    </Example>
  );
}
