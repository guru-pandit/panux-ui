// Live demos for tag.mdx that render in a SERVER module (no "use client"): the G5 proof, inside a
// real Next build, that `Tag` (Root, Label, RemoveButton and Group, including `asChild` and a
// remove button that is a plain submit button) can be imported into a Server Component and
// rendered there. A remove button with no `onRemove` and no `onClick` attaches no click handler,
// so it is plain markup. `next build` therefore proves the import graph and the prerender; the
// pin test `serverDemos.test.ts` fails if a directive, a hook, a handler or a ref is added here,
// so the proof cannot be silenced by turning this file into a client module. The demos that hold
// state (removal, focus return, truncation, the filter bar) live in TagDemos.tsx. Only `Example`
// (the preview chrome) and the small readout in TagDemoHelpers.tsx are client components, and only
// serialisable props cross to them. The demo-source generator globs `app/components/*Demos.tsx`,
// so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Galleries sit inside `Group wrap` or one full-width `Stack`: `Example`'s preview pane is a
// flex-wrap container, so without a wrapper each row would shrink to its content width.

import { Group } from '@panux-ui/react/group';
import { Icon } from '@panux-ui/react/icon';
import { Stack } from '@panux-ui/react/stack';
import { Tag } from '@panux-ui/react/tag';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import dataDisplayStyles from './DataDisplayClassNameDemo.module.css';
import { Example } from './Example';
import { FormRemovalReadout } from './TagDemoHelpers';

export function TagUsageExample() {
  return (
    <Example>
      <Group wrap>
        <Tag.Root>
          <Tag.Label>Design</Tag.Label>
        </Tag.Root>
        <Tag.Root colorScheme="accent">
          <Tag.Label>Research</Tag.Label>
        </Tag.Root>
      </Group>
    </Example>
  );
}

export function TagSizesExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Tag.Root key={size} size={size}>
            <Tag.Label>size=&quot;{size}&quot;</Tag.Label>
          </Tag.Root>
        ))}
      </Group>
    </Example>
  );
}

export function TagVariantsExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        {(['solid', 'subtle', 'outline'] as const).map((variant) => (
          <Tag.Root key={variant} variant={variant} colorScheme="accent">
            <Tag.Label>variant=&quot;{variant}&quot;</Tag.Label>
          </Tag.Root>
        ))}
      </Group>
    </Example>
  );
}

export function TagColorsExample() {
  return (
    <Example>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto repeat(3, max-content)',
          gap: 'var(--panux-space-3) var(--panux-space-5)',
          alignItems: 'center',
        }}
      >
        <span />
        {(['solid', 'subtle', 'outline'] as const).map((variant) => (
          <Text key={variant} as="span" size="sm" colorScheme="muted">
            {variant}
          </Text>
        ))}
        {(['accent', 'neutral', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
          <div key={colorScheme} style={{ display: 'contents' }}>
            <Text as="span" size="sm" colorScheme="muted">
              {colorScheme}
            </Text>
            {(['solid', 'subtle', 'outline'] as const).map((variant) => (
              <Tag.Root key={variant} variant={variant} colorScheme={colorScheme}>
                <Tag.Label>{colorScheme}</Tag.Label>
              </Tag.Root>
            ))}
          </div>
        ))}
      </div>
    </Example>
  );
}

export function TagRadiusExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
          <Tag.Root key={radius} radius={radius} size="lg" variant="outline" colorScheme="accent">
            <Tag.Label>radius=&quot;{radius}&quot;</Tag.Label>
          </Tag.Root>
        ))}
      </Group>
    </Example>
  );
}

export function TagWithIconExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="md" wrap>
          {(['sm', 'md', 'lg'] as const).map((size) => (
            <Tag.Root key={size} size={size} colorScheme="success">
              <Icon>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </Icon>
              <Tag.Label>Verified ({size})</Tag.Label>
            </Tag.Root>
          ))}
        </Group>
        <Group gap="md" wrap>
          {(['solid', 'subtle', 'outline'] as const).map((variant) => (
            <Tag.Root key={variant} variant={variant} colorScheme="warning">
              <Icon size="sm">
                <path d="M12 4l9 16H3z" />
                <path d="M12 10v4" />
                <path d="M12 17h.01" />
              </Icon>
              <Tag.Label>{variant}</Tag.Label>
            </Tag.Root>
          ))}
        </Group>
      </Stack>
    </Example>
  );
}

export function TagDisabledExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="md" wrap>
          {(['solid', 'subtle', 'outline'] as const).map((variant) => (
            <Tag.Root key={variant} variant={variant} colorScheme="accent">
              <Tag.Label>{variant}</Tag.Label>
              <Tag.RemoveButton label={`Remove ${variant}`} disabled />
            </Tag.Root>
          ))}
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          Only the remove button is disabled: it is skipped by Tab, does nothing on click and sets{' '}
          <code>data-disabled</code>. The Tag itself is not dimmed, so its text keeps full contrast.
        </Text>
      </Stack>
    </Example>
  );
}

export function TagAsLinkExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        {(['solid', 'subtle', 'outline'] as const).map((variant) => (
          <Tag.Root key={variant} asChild variant={variant} colorScheme="accent">
            <a href="/docs/components/tag#as-link">
              <Tag.Label>#{variant}</Tag.Label>
            </a>
          </Tag.Root>
        ))}
      </Group>
    </Example>
  );
}

export function TagFormRemovalExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <form method="get" action="/docs/components/tag#form-removal">
          <Tag.Group aria-label="Topics">
            {['Design', 'Research', 'Engineering'].map((topic) => (
              <Tag.Root key={topic}>
                <Tag.Label>{topic}</Tag.Label>
                <Tag.RemoveButton
                  type="submit"
                  name="remove"
                  value={topic}
                  label={`Remove ${topic}`}
                />
              </Tag.Root>
            ))}
          </Tag.Group>
        </form>
        <FormRemovalReadout />
      </Stack>
    </Example>
  );
}

export function TagClassNameStylingExample() {
  return (
    <Example>
      <Group gap="md" wrap>
        <Tag.Root>
          <Tag.Label>release</Tag.Label>
        </Tag.Root>
        <Tag.Root className={dataDisplayStyles.upperTag}>
          <Tag.Label>release</Tag.Label>
        </Tag.Root>
      </Group>
    </Example>
  );
}

export function TagStylingExample() {
  const custom = {
    '--panux-tag-bg': 'var(--panux-warning-bg)',
    '--panux-tag-fg': 'var(--panux-warning-text)',
    '--panux-tag-border-color': 'var(--panux-warning-solid)',
    '--panux-tag-radius': 'var(--panux-radius-full)',
    '--panux-tag-padding-inline': 'var(--panux-space-4)',
  } as CSSProperties;
  return (
    <Example>
      <Group gap="md" wrap>
        <Tag.Root style={custom}>
          <Tag.Label>Needs review</Tag.Label>
        </Tag.Root>
        <Tag.Root style={{ '--panux-tag-height': '2.5rem' } as CSSProperties}>
          <Tag.Label>Taller</Tag.Label>
        </Tag.Root>
      </Group>
    </Example>
  );
}
