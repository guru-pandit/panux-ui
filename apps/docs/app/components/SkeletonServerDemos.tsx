// Live demos for skeleton.mdx that render in a SERVER module (no "use client"): the G5 proof, inside a
// real Next build, that `Skeleton` (every variant and radius, `loading={false}`, `asChild`) can be imported
// into a Server Component and rendered there. Skeleton has no state, no context and no handler, so every
// demo here is plain markup. The demo that toggles `loading` lives in SkeletonDemos.tsx; the pin test
// `serverDemos.test.ts` fails if a directive, a hook, a handler or a ref is added here, so the proof
// cannot be silenced by turning this file into a client module. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Galleries sit inside one full-width grid or `Stack`: `Example`'s preview pane is a flex-wrap
// container, so without a full-width wrapper each box would shrink to its content width.

import { Group } from '@panux-ui/react/group';
import { Skeleton } from '@panux-ui/react/skeleton';
import { Stack } from '@panux-ui/react/stack';
import { Table } from '@panux-ui/react/table';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import feedbackStyles from './SkeletonClassNameDemo.module.css';
import { Example } from './Example';

// `auto-fit` + `minmax(min(100%, ...), 1fr)`: the cells reflow to one column instead of overflowing a
// narrow viewport (390px, 400% zoom).
const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))',
  gap: 'var(--panux-space-6)',
  width: '100%',
  alignItems: 'start',
};

export function SkeletonUsageExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%' }}>
        <Skeleton variant="text" />
        <Skeleton
          variant="text"
          style={{ '--panux-skeleton-inline-size': '70%' } as CSSProperties}
        />
      </Stack>
    </Example>
  );
}

export function SkeletonVariantsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Stack gap="sm">
          <Skeleton variant="text" />
          <Text as="span" size="sm" colorScheme="muted">
            variant=&quot;text&quot;: a one-line box, 1em high
          </Text>
        </Stack>
        <Stack gap="sm">
          <Skeleton
            variant="rect"
            style={{ '--panux-skeleton-block-size': '5rem' } as CSSProperties}
          />
          <Text as="span" size="sm" colorScheme="muted">
            variant=&quot;rect&quot;: fills the inline axis, sized by a height or its children
          </Text>
        </Stack>
        <Stack gap="sm">
          <Skeleton variant="circle" />
          <Text as="span" size="sm" colorScheme="muted">
            variant=&quot;circle&quot;: a square with a full radius, 2.5rem by default
          </Text>
        </Stack>
      </div>
    </Example>
  );
}

export function SkeletonRadiusExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
          <Stack key={radius} gap="sm">
            <Skeleton
              radius={radius}
              style={{ '--panux-skeleton-block-size': '3rem' } as CSSProperties}
            />
            <Text as="span" size="sm" colorScheme="muted">
              radius=&quot;{radius}&quot;
            </Text>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function SkeletonSizingExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <Group gap="md" align="center" wrap>
          <Skeleton
            variant="circle"
            style={{ '--panux-skeleton-inline-size': '4rem' } as CSSProperties}
          />
          <Skeleton
            variant="text"
            style={{ '--panux-skeleton-inline-size': '12rem' } as CSSProperties}
          />
          <Skeleton
            variant="rect"
            style={
              {
                '--panux-skeleton-inline-size': '6rem',
                '--panux-skeleton-block-size': '2rem',
              } as CSSProperties
            }
          />
        </Group>
        <Group gap="md" align="center" wrap>
          <Skeleton style={{ inlineSize: 'auto' }}>
            <Text as="span" size="lg">
              Ada Lovelace
            </Text>
          </Skeleton>
          <Text as="span" size="sm" colorScheme="muted">
            A box sized by its own children: the text keeps the layout and paints nothing.
          </Text>
        </Group>
      </Stack>
    </Example>
  );
}

export function SkeletonLoadingExample() {
  const profile = (loading: boolean) => (
    <Group gap="md" align="center">
      <Skeleton
        variant="circle"
        loading={loading}
        style={{ '--panux-skeleton-inline-size': '3rem' } as CSSProperties}
      >
        <Text as="span" size="lg">
          AL
        </Text>
      </Skeleton>
      <Skeleton
        variant="text"
        loading={loading}
        style={{ '--panux-skeleton-inline-size': '8rem' } as CSSProperties}
      >
        <Text as="span">Ada Lovelace</Text>
      </Skeleton>
    </Group>
  );
  return (
    <Example>
      <div style={gridStyle}>
        <Stack gap="sm">
          {profile(true)}
          <Text as="span" size="sm" colorScheme="muted">
            loading (the default)
          </Text>
        </Stack>
        <Stack gap="sm">
          {profile(false)}
          <Text as="span" size="sm" colorScheme="muted">
            loading={'{false}'}
          </Text>
        </Stack>
      </div>
    </Example>
  );
}

export function SkeletonTextLinesExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%', maxInlineSize: '24rem' }}>
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton
          variant="text"
          style={{ '--panux-skeleton-inline-size': '60%' } as CSSProperties}
        />
      </Stack>
    </Example>
  );
}

export function SkeletonAsChildExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Stack gap="sm">
          <ul style={{ margin: 0, paddingInlineStart: 0, listStyle: 'none' }}>
            <Skeleton asChild>
              <li data-owner="my-own-element">Ada Lovelace</li>
            </Skeleton>
          </ul>
          <Text as="span" size="sm" colorScheme="muted">
            loading: the &lt;li&gt; takes the fill and hides its text
          </Text>
        </Stack>
        <Stack gap="sm">
          <ul style={{ margin: 0, paddingInlineStart: 0, listStyle: 'none' }}>
            <Skeleton asChild loading={false}>
              <li data-owner="my-own-element">Ada Lovelace</li>
            </Skeleton>
          </ul>
          <Text as="span" size="sm" colorScheme="muted">
            loading={'{false}'}: the &lt;li&gt; renders plainly, with no skeleton class
          </Text>
        </Stack>
      </div>
    </Example>
  );
}

export function SkeletonTableLoadingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Table.ScrollArea aria-label="Invoices, loading">
          <Table.Root status="loading" variant="outline" size="sm">
            <Table.Caption>Invoices, loading</Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell scope="col">Invoice</Table.HeaderCell>
                <Table.HeaderCell scope="col">Customer</Table.HeaderCell>
                <Table.HeaderCell scope="col" align="end">
                  Amount
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {[0, 1, 2].map((row) => (
                <Table.Loading key={row}>
                  <Table.Cell>
                    <Skeleton
                      variant="text"
                      style={{ '--panux-skeleton-inline-size': '5rem' } as CSSProperties}
                    />
                  </Table.Cell>
                  <Table.Cell>
                    <Skeleton
                      variant="text"
                      style={{ '--panux-skeleton-inline-size': '9rem' } as CSSProperties}
                    />
                  </Table.Cell>
                  <Table.Cell align="end">
                    <Skeleton
                      variant="text"
                      style={
                        {
                          '--panux-skeleton-inline-size': '3rem',
                          marginInlineStart: 'auto',
                        } as CSSProperties
                      }
                    />
                  </Table.Cell>
                </Table.Loading>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
      </div>
    </Example>
  );
}

export function SkeletonClassNameStylingExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%' }}>
        <Skeleton variant="text" />
        <Skeleton variant="text" className={feedbackStyles.softSkeleton} />
      </Stack>
    </Example>
  );
}

export function SkeletonStylingExample() {
  const custom = {
    '--panux-skeleton-bg': 'var(--panux-accent-bg)',
    '--panux-skeleton-radius': 'var(--panux-radius-full)',
    '--panux-skeleton-block-size': '1.5rem',
  } as CSSProperties;
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%' }}>
        <Skeleton variant="text" style={custom} />
        <Skeleton
          variant="text"
          style={{ '--panux-skeleton-block-size': '2rem' } as CSSProperties}
        />
      </Stack>
    </Example>
  );
}
