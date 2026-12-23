// Live demos for list.mdx. A SERVER module (no "use client"), like BlockquoteDemos.tsx:
// List has no context and no state and imports only the hook-free `@panux-ui/core/slot`
// subpath, so the Next build of this page proves a Server Component can render it,
// `asChild` included. No pin test covers this file; the Next build is the proof (a hook or handler here fails it).
//
// Galleries sit inside one full-width grid or `Stack`: `Example`'s preview pane is a
// flex-wrap container, so without a full-width wrapper each list would shrink to its
// content width.

import { Button } from '@panux-ui/react/button';
import { Card } from '@panux-ui/react/card';
import { Link } from '@panux-ui/react/link';
import { List } from '@panux-ui/react/list';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import dataDisplayStyles from './DataDisplayClassNameDemo.module.css';
import { Example } from './Example';

// `auto-fit` + `minmax(min(100%, ...), 1fr)`: the cells reflow to one column instead of
// overflowing a narrow viewport (390px, 400% zoom).
const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))',
  gap: 'var(--panux-space-6)',
  width: '100%',
};

const checkGlyph = (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    focusable="false"
  >
    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
  </svg>
);

export function ListUsageExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <List.Root>
          <List.Item>Install the package</List.Item>
          <List.Item>Import the stylesheet once</List.Item>
          <List.Item>Render a component</List.Item>
        </List.Root>
      </div>
    </Example>
  );
}

export function ListSizesExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Stack key={size} gap="sm">
            <Text size="sm" colorScheme="muted">
              size=&quot;{size}&quot;
            </Text>
            <List.Root size={size}>
              <List.Item>Tokens</List.Item>
              <List.Item>Recipes</List.Item>
              <List.Item>Components</List.Item>
            </List.Root>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function ListVariantsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['plain', 'divided'] as const).map((variant) => (
          <Stack key={variant} gap="sm">
            <Text size="sm" colorScheme="muted">
              variant=&quot;{variant}&quot;
            </Text>
            <List.Root variant={variant}>
              <List.Item>Install the package</List.Item>
              <List.Item>Import the stylesheet once</List.Item>
              <List.Item>Render a component</List.Item>
            </List.Root>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function ListOrderedExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Stack gap="sm">
          <Text size="sm" colorScheme="muted">
            ordered
          </Text>
          <List.Root ordered>
            <List.Item>Write the plan</List.Item>
            <List.Item>Build it</List.Item>
            <List.Item>Review it</List.Item>
          </List.Root>
        </Stack>
        <Stack gap="sm">
          <Text size="sm" colorScheme="muted">
            ordered, start={5}
          </Text>
          <List.Root ordered start={5}>
            <List.Item>Write the plan</List.Item>
            <List.Item>Build it</List.Item>
            <List.Item>Review it</List.Item>
          </List.Root>
        </Stack>
        <Stack gap="sm">
          <Text size="sm" colorScheme="muted">
            ordered, reversed
          </Text>
          <List.Root ordered reversed>
            <List.Item>Write the plan</List.Item>
            <List.Item>Build it</List.Item>
            <List.Item>Review it</List.Item>
          </List.Root>
        </Stack>
      </div>
    </Example>
  );
}

export function ListMarkersExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['default', 'none'] as const).map((marker) => (
          <Stack key={marker} gap="sm">
            <Text size="sm" colorScheme="muted">
              marker=&quot;{marker}&quot;
            </Text>
            <List.Root marker={marker}>
              <List.Item>Install the package</List.Item>
              <List.Item>Import the stylesheet once</List.Item>
              <List.Item>Render a component</List.Item>
            </List.Root>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function ListWithIndicatorsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <List.Root marker="none">
          <List.Item>
            <List.Indicator>{checkGlyph}</List.Indicator>
            Zero runtime styles
          </List.Item>
          <List.Item>
            <List.Indicator>{checkGlyph}</List.Indicator>
            Server Component ready, with a second line of text to show that the glyph stays on the
            first line
          </List.Item>
          <List.Item>
            <List.Indicator>{checkGlyph}</List.Indicator>
            Tokens for light, dark and contrast
          </List.Item>
        </List.Root>
        <List.Root marker="none" variant="divided">
          <List.Item>
            <List.Indicator>1</List.Indicator>
            Create the project
          </List.Item>
          <List.Item>
            <List.Indicator>2</List.Indicator>
            Install the packages
          </List.Item>
          <List.Item>
            <List.Indicator>3</List.Indicator>
            Add the theme provider
          </List.Item>
        </List.Root>
      </div>
    </Example>
  );
}

export function ListNestedExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <List.Root>
          <List.Item>
            Components
            <List.Root size="sm">
              <List.Item>Layout</List.Item>
              <List.Item>Typography</List.Item>
            </List.Root>
          </List.Item>
          <List.Item>
            Steps
            <List.Root ordered size="sm">
              <List.Item>Install</List.Item>
              <List.Item>Configure</List.Item>
            </List.Root>
          </List.Item>
        </List.Root>
      </div>
    </Example>
  );
}

export function ListRightToLeftExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <List.Root dir="ltr" lang="en">
          <List.Item>Left to right: the markers sit on the left</List.Item>
          <List.Item>The indent follows the direction</List.Item>
        </List.Root>
        <List.Root dir="rtl" lang="ar">
          <List.Item>من اليمين إلى اليسار: تقع العلامات على اليمين</List.Item>
          <List.Item>ويتبع الإزاحة اتجاه النص</List.Item>
        </List.Root>
      </div>
    </Example>
  );
}

export function ListAsAnotherElementExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <List.Root asChild>
          <ul id="list-as-child">
            <List.Item asChild>
              <li id="list-as-child-item">
                A <Link href="/docs/components/link">link</Link> inside an item rendered onto its own
                li
              </li>
            </List.Item>
            <List.Item>An ordinary item</List.Item>
          </ul>
        </List.Root>
      </div>
    </Example>
  );
}

export function ListCompositionExample() {
  return (
    <Example>
      <div style={{ width: '100%', maxWidth: '24rem' }}>
        <Card.Root>
          <Card.Header>
            <Card.Title>Team plan</Card.Title>
            <Card.Description>For groups that ship together.</Card.Description>
          </Card.Header>
          <Card.Body>
            <List.Root marker="none" size="sm">
              <List.Item>
                <List.Indicator>{checkGlyph}</List.Indicator>
                Unlimited projects
              </List.Item>
              <List.Item>
                <List.Indicator>{checkGlyph}</List.Indicator>
                Shared themes
              </List.Item>
              <List.Item>
                <List.Indicator>{checkGlyph}</List.Indicator>
                Priority support
              </List.Item>
            </List.Root>
          </Card.Body>
          <Card.Footer>
            <Button size="sm">Choose plan</Button>
          </Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}

export function ListClassNameStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <List.Root>
          <List.Item className={dataDisplayStyles.strongItem}>Emphasised by a className</List.Item>
          <List.Item>An ordinary item</List.Item>
        </List.Root>
      </div>
    </Example>
  );
}

export function ListStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <List.Root
          variant="divided"
          style={
            {
              '--panux-list-marker-color': 'var(--panux-accent-solid)',
              '--panux-list-divider-color': 'var(--panux-accent-solid)',
              '--panux-list-indent': 'var(--panux-space-8)',
              '--panux-list-gap': 'var(--panux-space-4)',
            } as CSSProperties
          }
        >
          <List.Item>Variables set once on Root</List.Item>
          <List.Item>reach every item below it</List.Item>
          <List.Item>and the dividers between them</List.Item>
        </List.Root>
      </div>
    </Example>
  );
}
