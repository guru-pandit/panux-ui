// Live demos for card.mdx. A SERVER module (no "use client"), like BlockquoteDemos.tsx:
// Card has no context and no state and imports only the hook-free `@panux-ui/core/slot`
// subpath, so the Next build of this page proves a Server Component can render it,
// `asChild` included. No pin test covers this file; the Next build is the proof (a hook or handler here fails it).
// The interactive demos use links and a Button with no handler, which a server module can
// render; nothing here needs a client event handler.
//
// Galleries sit inside one full-width grid: `Example`'s preview pane is a flex-wrap
// container, so without a full-width wrapper each Card would shrink to its content width.

import { Button } from '@panux-ui/react/button';
import { Card } from '@panux-ui/react/card';
import { DataList } from '@panux-ui/react/data-list';
import { Link } from '@panux-ui/react/link';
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
  gap: 'var(--panux-space-5)',
  width: '100%',
};

export function CardUsageExample() {
  return (
    <Example>
      <div style={{ width: '100%', maxWidth: '24rem' }}>
        <Card.Root>
          <Card.Header>
            <Card.Title>Project settings</Card.Title>
            <Card.Description>Names, visibility and who can edit.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Text as="p">
              A card groups one topic: a heading, the text that supports it, the content and the
              actions.
            </Text>
          </Card.Body>
          <Card.Footer>
            <Button size="sm">Save</Button>
            <Button size="sm" variant="ghost">
              Cancel
            </Button>
          </Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardVariantsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['outline', 'subtle', 'elevated'] as const).map((variant) => (
          <Card.Root key={variant} variant={variant}>
            <Card.Header>
              <Card.Title>{variant}</Card.Title>
              <Card.Description>variant=&quot;{variant}&quot;</Card.Description>
            </Card.Header>
            <Card.Body>
              <Text as="p">The surface changes. The layout does not.</Text>
            </Card.Body>
            <Card.Footer>
              <Text size="sm" colorScheme="muted">
                Footer band
              </Text>
            </Card.Footer>
          </Card.Root>
        ))}
      </div>
    </Example>
  );
}

export function CardSizesExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Card.Root key={size} size={size}>
            <Card.Header>
              <Card.Title>size {size}</Card.Title>
              <Card.Description>Inset, gaps and title size.</Card.Description>
            </Card.Header>
            <Card.Body>
              <Text as="p">Body text.</Text>
            </Card.Body>
            <Card.Footer>
              <Button size="sm" variant="outline">
                Action
              </Button>
            </Card.Footer>
          </Card.Root>
        ))}
      </div>
    </Example>
  );
}

export function CardRadiusExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
          <Card.Root key={radius} radius={radius} variant="subtle">
            <Card.Header>
              <Card.Title>{radius}</Card.Title>
            </Card.Header>
            <Card.Footer>
              <Text size="sm" colorScheme="muted">
                radius=&quot;{radius}&quot;
              </Text>
            </Card.Footer>
          </Card.Root>
        ))}
      </div>
    </Example>
  );
}

export function CardPartsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Card.Root>
          <Card.Body>
            <Text as="p">Body only: no heading and no footer.</Text>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Header>
            <Card.Title>Header and body</Card.Title>
          </Card.Header>
          <Card.Body>
            <Text as="p">Title without a description.</Text>
          </Card.Body>
        </Card.Root>
        <Card.Root>
          <Card.Header>
            <Card.Title>All six parts</Card.Title>
            <Card.Description>Description under the title.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Text as="p">Body.</Text>
          </Card.Body>
          <Card.Footer>Footer</Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardWithFooterExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Card.Root>
          <Card.Header>
            <Card.Title>Invite a teammate</Card.Title>
          </Card.Header>
          <Card.Footer>
            <Button size="sm">Send invite</Button>
            <Button size="sm" variant="ghost">
              Copy link
            </Button>
          </Card.Footer>
        </Card.Root>
        <Card.Root variant="subtle">
          <Card.Header>
            <Card.Title>Release notes</Card.Title>
          </Card.Header>
          <Card.Footer>
            <Text size="sm" colorScheme="muted">
              Updated 4 March
            </Text>
          </Card.Footer>
        </Card.Root>
        <Card.Root variant="elevated" radius="sm">
          <Card.Header>
            <Card.Title>Billing</Card.Title>
          </Card.Header>
          <Card.Footer>
            <Button size="sm" variant="outline">
              Manage
            </Button>
          </Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardInteractiveExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Card.Root interactive>
          <Card.Header>
            <Card.Title>
              <Link href="/docs/components/button" variant="standalone" colorScheme="neutral">
                Button
              </Link>
            </Card.Title>
            <Card.Description>Press anywhere on the card to follow the link.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Text as="p">interactive</Text>
          </Card.Body>
        </Card.Root>
        <Card.Root interactive>
          <Card.Header>
            <Card.Title>
              <Link href="/docs/components/input" variant="standalone" colorScheme="neutral">
                Input
              </Link>
            </Card.Title>
            <Card.Description>A nested button stays independent.</Card.Description>
          </Card.Header>
          <Card.Footer>
            <Button size="sm" variant="outline">
              Pin
            </Button>
          </Card.Footer>
        </Card.Root>
        <Card.Root>
          <Card.Header>
            <Card.Title>Static</Card.Title>
            <Card.Description>No link, no hover state, no stretched area.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Text as="p">interactive is absent</Text>
          </Card.Body>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardRightToLeftExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <Card.Root dir="ltr" lang="en">
          <Card.Header>
            <Card.Title>Left to right</Card.Title>
            <Card.Description>The footer band follows the direction.</Card.Description>
          </Card.Header>
          <Card.Footer>
            <Button size="sm">Save</Button>
          </Card.Footer>
        </Card.Root>
        <Card.Root dir="rtl" lang="ar">
          <Card.Header>
            <Card.Title>من اليمين إلى اليسار</Card.Title>
            <Card.Description>يتبع شريط التذييل اتجاه النص.</Card.Description>
          </Card.Header>
          <Card.Footer>
            <Button size="sm">حفظ</Button>
          </Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardAsAnotherElementExample() {
  return (
    <Example>
      <div style={{ width: '100%', maxWidth: '24rem' }}>
        <Card.Root asChild>
          <article id="card-as-child">
            <Card.Header>
              <Card.Title asChild>
                <h2 id="card-as-child-title">An article card</h2>
              </Card.Title>
              <Card.Description>Root is an article and the title is an h2.</Card.Description>
            </Card.Header>
            <Card.Body asChild>
              <section aria-labelledby="card-as-child-title">
                <Text as="p">The body is a section named by the title.</Text>
              </section>
            </Card.Body>
          </article>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardCompositionExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <div style={{ width: '100%', maxWidth: '26rem' }}>
          <Card.Root variant="elevated">
            <Card.Header>
              <Card.Title>Ada Example</Card.Title>
              <Card.Description>Platform lead</Card.Description>
            </Card.Header>
            <Card.Body>
              <DataList.Root orientation="horizontal" variant="divided" size="sm">
                <DataList.Item>
                  <DataList.Label>Team</DataList.Label>
                  <DataList.Value>Platform</DataList.Value>
                </DataList.Item>
                <DataList.Item>
                  <DataList.Label>Location</DataList.Label>
                  <DataList.Value>Lisbon</DataList.Value>
                </DataList.Item>
                <DataList.Item>
                  <DataList.Label>Joined</DataList.Label>
                  <DataList.Value>2024</DataList.Value>
                </DataList.Item>
              </DataList.Root>
            </Card.Body>
            <Card.Footer>
              <Button size="sm">Message</Button>
              <Button size="sm" variant="ghost">
                View profile
              </Button>
            </Card.Footer>
          </Card.Root>
        </div>
        <div style={gridStyle}>
          {(
            [
              ['/docs/components/checkbox', 'Checkbox', 'A native checkbox with an indeterminate state.'],
              ['/docs/components/select', 'Select', 'A custom select with typeahead.'],
              ['/docs/components/slider', 'Slider', 'A number or a range, by drag or keyboard.'],
            ] as const
          ).map(([href, name, description]) => (
            <Card.Root key={href} interactive size="sm">
              <Card.Header>
                <Card.Title>
                  <Link href={href} variant="standalone" colorScheme="neutral">
                    {name}
                  </Link>
                </Card.Title>
                <Card.Description>{description}</Card.Description>
              </Card.Header>
            </Card.Root>
          ))}
        </div>
      </Stack>
    </Example>
  );
}

export function CardClassNameStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%', maxWidth: '24rem' }}>
        <Card.Root className={dataDisplayStyles.centeredCard}>
          <Card.Header>
            <Card.Title>Centered text</Card.Title>
            <Card.Description>text-align from a className.</Card.Description>
          </Card.Header>
          <Card.Body>
            <Text as="p">The recipe never sets text-align, so the class applies directly.</Text>
          </Card.Body>
        </Card.Root>
      </div>
    </Example>
  );
}

export function CardStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%', maxWidth: '24rem' }}>
        <Card.Root
          style={
            {
              '--panux-card-bg': 'var(--panux-accent-bg)',
              '--panux-card-border-color': 'var(--panux-accent-solid)',
              '--panux-card-radius': 'var(--panux-radius-sm)',
              '--panux-card-padding': 'var(--panux-space-6)',
              '--panux-card-title-size': 'var(--panux-font-size-xl)',
              '--panux-card-footer-bg': 'var(--panux-bg-canvas)',
            } as CSSProperties
          }
        >
          <Card.Header>
            <Card.Title>Per-instance variables</Card.Title>
            <Card.Description>Set once on Root, read by every part.</Card.Description>
          </Card.Header>
          <Card.Footer>
            <Button size="sm">Action</Button>
          </Card.Footer>
        </Card.Root>
      </div>
    </Example>
  );
}
