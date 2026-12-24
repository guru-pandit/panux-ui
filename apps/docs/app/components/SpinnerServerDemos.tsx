// Live demos for spinner.mdx that render in a SERVER module (no "use client"): the G5 proof, inside a
// real Next build, that `Spinner` (every size, a labelled progressbar, `asChild`) can be imported into a
// Server Component and rendered there. Spinner has no state and no handler, so every demo here is plain
// markup. The one demo that holds state (a busy region that toggles) lives in SpinnerDemos.tsx; the pin test
// `serverDemos.test.ts` fails if a directive, a hook, a handler or a ref is added here, so the proof
// cannot be silenced by turning this file into a client module. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Galleries sit inside `Group wrap` or one full-width `Stack`: `Example`'s preview pane is a
// flex-wrap container, so without a wrapper each row would shrink to its content width.

import { Button } from '@panux-ui/react/button';
import { Group } from '@panux-ui/react/group';
import { Spinner } from '@panux-ui/react/spinner';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import feedbackStyles from './SpinnerClassNameDemo.module.css';
import { Example } from './Example';

export function SpinnerUsageExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        <Spinner />
        <Spinner size="md" />
        <Text as="span">
          <Spinner /> Loading
        </Text>
      </Group>
    </Example>
  );
}

export function SpinnerSizesExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="lg" wrap align="center">
          {(['inherit', 'sm', 'md', 'lg'] as const).map((size) => (
            <Group key={size} gap="sm" align="center">
              <Spinner size={size} />
              <Text as="span" size="sm" colorScheme="muted">
                size=&quot;{size}&quot;
              </Text>
            </Group>
          ))}
        </Group>
        <Group gap="lg" wrap align="center">
          {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
            <Text key={size} as="span" size={size}>
              <Spinner /> inherit in text {size}
            </Text>
          ))}
        </Group>
      </Stack>
    </Example>
  );
}

export function SpinnerColorExample() {
  return (
    <Example>
      <Group gap="lg" wrap align="center">
        {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map(
          (colorScheme) => (
            <Text key={colorScheme} as="span" colorScheme={colorScheme}>
              <Spinner size="md" /> {colorScheme}
            </Text>
          ),
        )}
      </Group>
    </Example>
  );
}

export function SpinnerLabelExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="md" wrap align="center">
          <Spinner size="md" />
          <Text as="span" size="sm" colorScheme="muted">
            No label: aria-hidden, decorative
          </Text>
        </Group>
        <Group gap="md" wrap align="center">
          <Spinner size="md" label="Loading messages" />
          <Text as="span" size="sm" colorScheme="muted">
            label=&quot;Loading messages&quot;: role=&quot;progressbar&quot; with that name
          </Text>
        </Group>
      </Stack>
    </Example>
  );
}

export function SpinnerInsideButtonExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        <Button variant="outline" size="sm" disabled>
          <Spinner /> Saving
        </Button>
        <Button variant="solid" size="md" disabled>
          <Spinner /> Saving
        </Button>
        <Button variant="subtle" size="lg" disabled>
          <Spinner /> Saving
        </Button>
      </Group>
    </Example>
  );
}

export function SpinnerAsChildExample() {
  return (
    <Example>
      <Group gap="md" wrap align="center">
        <Spinner asChild size="md">
          <i data-owner="my-own-element" />
        </Spinner>
        <Spinner asChild size="md" label="Syncing">
          <i data-owner="my-own-element" />
        </Spinner>
      </Group>
    </Example>
  );
}

export function SpinnerClassNameStylingExample() {
  return (
    <Example>
      <Group gap="md" wrap align="center">
        <Spinner size="md" />
        <Spinner size="md" className={feedbackStyles.dimSpinner} />
      </Group>
    </Example>
  );
}

export function SpinnerStylingExample() {
  const slow = {
    '--panux-spinner-size': '2.5rem',
    '--panux-spinner-thickness': '0.25rem',
  } as CSSProperties;
  return (
    <Example>
      <Group gap="md" wrap align="center">
        <Spinner style={slow} />
        <Spinner style={{ '--panux-spinner-thickness': '1px' } as CSSProperties} size="lg" />
        <Text as="span" colorScheme="accent">
          <Spinner
            size="md"
            style={{ '--panux-spinner-thickness': '0.1875rem' } as CSSProperties}
          />
        </Text>
      </Group>
    </Example>
  );
}
