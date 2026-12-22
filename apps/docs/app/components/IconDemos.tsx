// Live demos for icon.mdx. A SERVER module (no "use client"), like KbdDemos.tsx: Icon has no
// context and no state and imports only the hook-free `@panux-ui/core/slot` and
// `@panux-ui/core/warn` subpaths, so the Next build of this page proves a Server Component can
// render it, `asChild` and `label` included. Nothing here uses a hook, a ref or a handler.
//
// Every glyph is an inline path drawn for this page on the 24 grid with the Icon defaults (a
// 1.75 round stroke); none is traced from another set, and none comes from @panux-ui/icons.
// Each demo declares its own paths so its Code tab is complete.
//
// Galleries sit inside `Group wrap` or one full-width `Stack`: `Example`'s preview pane is a
// flex-wrap container, so without a wrapper each row would shrink to its content width.

import { Button } from '@panux-ui/react/button';
import { Card } from '@panux-ui/react/card';
import { Group } from '@panux-ui/react/group';
import { Icon } from '@panux-ui/react/icon';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import dataDisplayStyles from './DataDisplayClassNameDemo.module.css';
import { Example } from './Example';

export function IconUsageExample() {
  return (
    <Example>
      <Group>
        <Icon size="lg">
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </Icon>
        <Icon size="lg" label="Add item">
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </Icon>
      </Group>
    </Example>
  );
}

export function IconSizesExample() {
  return (
    <Example>
      <Group gap="lg" wrap>
        {(['inherit', 'sm', 'md', 'lg'] as const).map((size) => (
          <Group key={size} gap="sm">
            <Icon size={size}>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </Icon>
            <Text as="span" size="sm" colorScheme="muted">
              size=&quot;{size}&quot;
            </Text>
          </Group>
        ))}
      </Group>
    </Example>
  );
}

export function IconInheritedSizeExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
          <Text
            key={size}
            as="p"
            size={size}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4em' }}
          >
            <Icon>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </Icon>
            Text size=&quot;{size}&quot; with a default icon
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function IconColorExample() {
  return (
    <Example>
      <Group gap="lg" wrap>
        {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((color) => (
          <Text key={color} as="div" colorScheme={color}>
            <Group gap="sm">
              <Icon size="md">
                <circle cx="12" cy="12" r="8" />
                <path d="M12 8v4.5" />
                <path d="M12 16h.01" />
              </Icon>
              {color}
            </Group>
          </Text>
        ))}
      </Group>
    </Example>
  );
}

export function IconLabelExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="sm">
          <Icon size="md">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </Icon>
          <Text as="span">Saved: decorative, the text names it (aria-hidden, no name)</Text>
        </Group>
        <Group gap="sm">
          <Icon size="md" label="Saved">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </Icon>
          <Text as="span">
            Labelled, nothing beside it names it (role=&quot;img&quot;, aria-label)
          </Text>
        </Group>
      </Stack>
    </Example>
  );
}

export function IconMirrorExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group dir="ltr" gap="lg" wrap>
          <Text as="span" size="sm" colorScheme="muted">
            dir=&quot;ltr&quot;
          </Text>
          <Group gap="sm">
            <Icon size="md">
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </Icon>
            mirror off
          </Group>
          <Group gap="sm">
            <Icon size="md" mirror>
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </Icon>
            mirror on
          </Group>
        </Group>
        <Group dir="rtl" gap="lg" wrap>
          <Text as="span" size="sm" colorScheme="muted">
            dir=&quot;rtl&quot;
          </Text>
          <Group gap="sm">
            <Icon size="md">
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </Icon>
            mirror off
          </Group>
          <Group gap="sm">
            <Icon size="md" mirror>
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </Icon>
            mirror on
          </Group>
        </Group>
      </Stack>
    </Example>
  );
}

export function IconCustomPathsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="lg" wrap>
          <Icon size="lg" label="Search">
            <circle cx="11" cy="11" r="6" />
            <path d="M20 20l-4.2-4.2" />
          </Icon>
          <Icon size="lg" label="Bookmark">
            <path d="M7 4h10v16l-5-3.5L7 20z" />
          </Icon>
          <Icon size="lg" label="Calendar">
            <rect x="4" y="5" width="16" height="15" rx="2" />
            <path d="M4 10h16" />
            <path d="M9 3v4" />
            <path d="M15 3v4" />
          </Icon>
          <Icon size="lg" label="Heavier stroke" strokeWidth={2.5}>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </Icon>
          <Icon size="lg" label="Filled" fill="currentColor" stroke="none">
            <circle cx="12" cy="12" r="7" />
          </Icon>
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          The first three keep every default (viewBox 0 0 24 24, no fill, a 1.75 round stroke). The
          last two override one svg attribute each, through a prop.
        </Text>
      </Stack>
    </Example>
  );
}

export function IconInsideButtonsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Group gap="md" wrap>
          {(['sm', 'md', 'lg'] as const).map((size) => (
            <Button key={size} size={size} variant="outline">
              <Icon>
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </Icon>
              Add ({size})
            </Button>
          ))}
        </Group>
        <Group gap="md" wrap>
          {(['sm', 'md', 'lg'] as const).map((size) => (
            <Button key={size} variant="outline">
              <Icon size={size}>
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </Icon>
              Icon size={size}
            </Button>
          ))}
        </Group>
        <Text as="p" size="sm" colorScheme="muted">
          First row: a default icon takes the size the Button gives its svg children, so it follows
          the Button size. Second row: an explicit size beats the Button rule.
        </Text>
      </Stack>
    </Example>
  );
}

export function IconAsChildExample() {
  return (
    <Example>
      <Group gap="lg" wrap>
        <Icon asChild size="lg">
          <svg>
            <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6.1L12 16.6 6.6 19.6l1.2-6.1L3.3 9.3l6.1-.7z" />
          </svg>
        </Icon>
        <Icon asChild size="lg" label="Starred">
          <svg strokeWidth={1}>
            <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6.1L12 16.6 6.6 19.6l1.2-6.1L3.3 9.3l6.1-.7z" />
          </svg>
        </Icon>
        <Icon asChild size="lg">
          <svg fill="currentColor" stroke="none">
            <path d="M8 5l11 7-11 7z" />
          </svg>
        </Icon>
      </Group>
    </Example>
  );
}

export function IconCompositionExample() {
  return (
    <Example>
      <div style={{ width: '100%', maxWidth: '26rem' }}>
        <Card.Root size="sm">
          <Card.Header>
            <Card.Title>Deploy status</Card.Title>
          </Card.Header>
          <Card.Body>
            <Stack gap="sm">
              <Text
                as="p"
                colorScheme="success"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5em' }}
              >
                <Icon size="md">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </Icon>
                Build passed
              </Text>
              <Text
                as="p"
                colorScheme="warning"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5em' }}
              >
                <Icon size="md">
                  <path d="M12 4l9 16H3z" />
                  <path d="M12 10v4" />
                  <path d="M12 17h.01" />
                </Icon>
                2 warnings
              </Text>
              <Text
                as="p"
                colorScheme="danger"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5em' }}
              >
                <Icon size="md" label="Error">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M9 9l6 6" />
                  <path d="M15 9l-6 6" />
                </Icon>
                Deploy blocked
              </Text>
            </Stack>
          </Card.Body>
          <Card.Footer>
            <Button size="sm" variant="outline">
              <Icon>
                <path d="M5 12h14" />
                <path d="M13 6l6 6-6 6" />
              </Icon>
              View log
            </Button>
          </Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}

export function IconClassNameStylingExample() {
  return (
    <Example>
      <Group gap="lg" wrap>
        <Icon size="lg">
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </Icon>
        <Icon size="lg" className={dataDisplayStyles.accentIcon}>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </Icon>
      </Group>
    </Example>
  );
}

export function IconStylingExample() {
  return (
    <Example>
      <Group gap="lg" wrap>
        {['1.25rem', '2rem', '3rem'].map((edge) => (
          <Icon key={edge} style={{ ['--panux-icon-size' as string]: edge } as CSSProperties}>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4.5" />
            <path d="M12 16h.01" />
          </Icon>
        ))}
      </Group>
    </Example>
  );
}
