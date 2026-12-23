// Live demos for data-list.mdx. A SERVER module (no "use client"), like BlockquoteDemos.tsx:
// DataList has no context and no state and imports only the hook-free `@panux-ui/core/slot`
// subpath, so the Next build of this page proves a Server Component can render it,
// `asChild` included. No pin test covers this file; the Next build is the proof (a hook or handler here fails it).
//
// Galleries sit inside one full-width grid or `Stack`: `Example`'s preview pane is a
// flex-wrap container, so without a full-width wrapper each list would shrink to its
// content width.

import { Card } from '@panux-ui/react/card';
import { DataList } from '@panux-ui/react/data-list';
import { Link } from '@panux-ui/react/link';
import { Prose } from '@panux-ui/react/prose';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import dataDisplayStyles from './DataDisplayClassNameDemo.module.css';
import { Example } from './Example';

// `auto-fit` + `minmax(min(100%, ...), 1fr)`: the cells reflow to one column instead of
// overflowing a narrow viewport (390px, 400% zoom).
const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))',
  gap: 'var(--panux-space-6)',
  width: '100%',
};

export function DataListUsageExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root>
          <DataList.Item>
            <DataList.Label>Name</DataList.Label>
            <DataList.Value>Ada Example</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Role</DataList.Label>
            <DataList.Value>Platform lead</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Location</DataList.Label>
            <DataList.Value>Lisbon</DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function DataListOrientationExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['vertical', 'horizontal'] as const).map((orientation) => (
          <Stack key={orientation} gap="sm">
            <Text size="sm" colorScheme="muted">
              orientation=&quot;{orientation}&quot;
            </Text>
            <DataList.Root orientation={orientation}>
              <DataList.Item>
                <DataList.Label>Name</DataList.Label>
                <DataList.Value>Ada Example</DataList.Value>
              </DataList.Item>
              <DataList.Item>
                <DataList.Label>Organization</DataList.Label>
                <DataList.Value>Example Co</DataList.Value>
              </DataList.Item>
              <DataList.Item>
                <DataList.Label>Status</DataList.Label>
                <DataList.Value>Active</DataList.Value>
              </DataList.Item>
            </DataList.Root>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function DataListSizesExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Stack key={size} gap="sm">
            <Text size="sm" colorScheme="muted">
              size=&quot;{size}&quot;
            </Text>
            <DataList.Root size={size}>
              <DataList.Item>
                <DataList.Label>Name</DataList.Label>
                <DataList.Value>Ada Example</DataList.Value>
              </DataList.Item>
              <DataList.Item>
                <DataList.Label>Status</DataList.Label>
                <DataList.Value>Active</DataList.Value>
              </DataList.Item>
            </DataList.Root>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function DataListVariantsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['plain', 'divided'] as const).map((variant) => (
          <Stack key={variant} gap="sm">
            <Text size="sm" colorScheme="muted">
              variant=&quot;{variant}&quot;
            </Text>
            <DataList.Root orientation="horizontal" variant={variant}>
              <DataList.Item>
                <DataList.Label>Name</DataList.Label>
                <DataList.Value>Ada Example</DataList.Value>
              </DataList.Item>
              <DataList.Item>
                <DataList.Label>Organization</DataList.Label>
                <DataList.Value>Example Co</DataList.Value>
              </DataList.Item>
              <DataList.Item>
                <DataList.Label>Status</DataList.Label>
                <DataList.Value>Active</DataList.Value>
              </DataList.Item>
            </DataList.Root>
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function DataListMultipleValuesExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root orientation="horizontal" variant="divided">
          <DataList.Item>
            <DataList.Label>Email</DataList.Label>
            <DataList.Value>ada@example.com</DataList.Value>
            <DataList.Value>ada.work@example.com</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Phone</DataList.Label>
            <DataList.Value>+351 210 000 000</DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function DataListStackBelowExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        {(['35rem', '25rem'] as const).map((width) => (
          <Stack key={width} gap="sm" style={{ width: '100%' }}>
            <Text size="sm" colorScheme="muted">
              A Root {width} wide
            </Text>
            <Stack gap="md" style={{ width: '100%' }}>
              {([undefined, 'sm', 'md'] as const).map((stackBelow) => (
                <div
                  key={stackBelow ?? 'absent'}
                  style={{
                    width: `min(${width}, 100%)`,
                    padding: 'var(--panux-space-3)',
                    border: '1px dashed var(--panux-border-default)',
                    borderRadius: 'var(--panux-radius-md)',
                  }}
                >
                  <Stack gap="sm">
                    <Text size="sm" colorScheme="muted">
                      {stackBelow === undefined ? 'stackBelow absent' : `stackBelow="${stackBelow}"`}
                    </Text>
                    <DataList.Root orientation="horizontal" stackBelow={stackBelow} size="sm">
                      <DataList.Item>
                        <DataList.Label>Name</DataList.Label>
                        <DataList.Value>Ada Example</DataList.Value>
                      </DataList.Item>
                      <DataList.Item>
                        <DataList.Label>Status</DataList.Label>
                        <DataList.Value>Active</DataList.Value>
                      </DataList.Item>
                    </DataList.Root>
                  </Stack>
                </div>
              ))}
            </Stack>
          </Stack>
        ))}
      </Stack>
    </Example>
  );
}

export function DataListRichValuesExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root orientation="horizontal" variant="divided">
          <DataList.Item>
            <DataList.Label>Website</DataList.Label>
            <DataList.Value>
              <Link href="/docs/components/link">panux-ui.design/docs/components/link</Link>
            </DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Path</DataList.Label>
            <DataList.Value>
              /var/lib/example/a-very-long-path-with-no-break-opportunities-at-all/current/release/config.json
            </DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Notes</DataList.Label>
            <DataList.Value>
              <p>Paragraphs inside a value get no block margin of their own.</p>
              <p>Space between them is yours to set.</p>
            </DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function DataListRightToLeftExample() {
  return (
    <Example>
      <div style={gridStyle}>
        <DataList.Root dir="ltr" lang="en" orientation="horizontal">
          <DataList.Item>
            <DataList.Label>Name</DataList.Label>
            <DataList.Value>Ada Example</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Status</DataList.Label>
            <DataList.Value>Active</DataList.Value>
          </DataList.Item>
        </DataList.Root>
        <DataList.Root dir="rtl" lang="ar" orientation="horizontal">
          <DataList.Item>
            <DataList.Label>الاسم</DataList.Label>
            <DataList.Value>آدا مثال</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>الحالة</DataList.Label>
            <DataList.Value>نشط</DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function DataListAsAnotherElementExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root asChild orientation="horizontal">
          <dl id="data-list-as-child">
            <DataList.Item asChild>
              <div id="data-list-as-child-item">
                <DataList.Label asChild>
                  <dt id="data-list-as-child-label">Name</dt>
                </DataList.Label>
                <DataList.Value asChild>
                  <dd id="data-list-as-child-value">Ada Example</dd>
                </DataList.Value>
              </div>
            </DataList.Item>
          </dl>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function DataListCompositionExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <div style={{ maxWidth: '26rem' }}>
          <Card.Root>
            <Card.Header>
              <Card.Title>Order 1042</Card.Title>
              <Card.Description>Placed on 4 March</Card.Description>
            </Card.Header>
            <Card.Body>
              <DataList.Root orientation="horizontal" variant="divided" size="sm">
                <DataList.Item>
                  <DataList.Label>Items</DataList.Label>
                  <DataList.Value>3</DataList.Value>
                </DataList.Item>
                <DataList.Item>
                  <DataList.Label>Shipping</DataList.Label>
                  <DataList.Value>Standard, 3 to 5 days</DataList.Value>
                </DataList.Item>
                <DataList.Item>
                  <DataList.Label>Total</DataList.Label>
                  <DataList.Value>€84.00</DataList.Value>
                </DataList.Item>
              </DataList.Root>
            </Card.Body>
          </Card.Root>
        </div>
        <Prose>
          <h3>Inside Prose</h3>
          <p>
            A data list inside Prose keeps its own spacing: the paragraphs in a value are not pushed
            apart by the page rhythm.
          </p>
          <DataList.Root orientation="horizontal">
            <DataList.Item>
              <DataList.Label>Version</DataList.Label>
              <DataList.Value>
                <p>0.1.0</p>
                <p>Pre-release</p>
              </DataList.Value>
            </DataList.Item>
          </DataList.Root>
        </Prose>
      </Stack>
    </Example>
  );
}

export function DataListClassNameStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root orientation="horizontal">
          <DataList.Item>
            <DataList.Label className={dataDisplayStyles.upperLabel}>Name</DataList.Label>
            <DataList.Value>Ada Example</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label className={dataDisplayStyles.upperLabel}>Status</DataList.Label>
            <DataList.Value>Active</DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function DataListStylingExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root
          orientation="horizontal"
          variant="divided"
          style={
            {
              '--panux-data-list-label-width': '12rem',
              '--panux-data-list-label-color': 'var(--panux-accent-text)',
              '--panux-data-list-rule': 'var(--panux-accent-solid)',
              '--panux-data-list-column-gap': 'var(--panux-space-8)',
            } as CSSProperties
          }
        >
          <DataList.Item>
            <DataList.Label>Name</DataList.Label>
            <DataList.Value>Ada Example</DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Status</DataList.Label>
            <DataList.Value>Active</DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}
