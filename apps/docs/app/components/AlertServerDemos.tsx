// Live demos for alert.mdx that render in a SERVER module (no "use client"): the G5 proof, inside a
// real Next build, that `Alert` (Root, Icon, Title, Description and CloseButton, including the Root handing
// its status to a direct Icon, an `asChild` Title and an `asChild` Root) can be imported into a Server
// Component and rendered there. A close button with no `onDismiss` and no `onClick` attaches no click
// handler, so it is plain markup. `next build` therefore proves the import graph and the prerender; the pin
// test `serverDemos.test.ts` fails if a directive, a hook, a handler or a ref is added here, so the proof
// cannot be silenced by turning this file into a client module. The demos that hold state (dismissal, the
// Announce composition) live in AlertDemos.tsx. The demo-source generator globs `app/components/*Demos.tsx`,
// so this file needs no extra registration (see scripts/generate-demo-source.mjs).
//
// Galleries sit inside one full-width `Stack` or grid: `Example`'s preview pane is a flex-wrap container,
// so without a full-width wrapper each alert would shrink to its content width.

import { Alert } from '@panux-ui/react/alert';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import feedbackStyles from './AlertClassNameDemo.module.css';
import { Example } from './Example';

const STATUSES = ['info', 'success', 'warning', 'error'] as const;

const TITLES = {
  info: 'Update available',
  success: 'Changes saved',
  warning: 'Storage almost full',
  error: 'Payment failed',
} as const;

// `auto-fit` + `minmax(min(100%, ...), 1fr)`: the grid reflows to one column instead of overflowing a
// narrow viewport (390px, 400% zoom).
const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))',
  gap: 'var(--panux-space-4)',
  width: '100%',
  alignItems: 'start',
};

export function AlertUsageExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root>
          <Alert.Icon />
          <Alert.Title>Update available</Alert.Title>
          <Alert.Description>
            Version 2.4 is ready to install. Restart to apply it.
          </Alert.Description>
        </Alert.Root>
      </Stack>
    </Example>
  );
}

export function AlertStatusesExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {STATUSES.map((status) => (
          <Alert.Root key={status} status={status}>
            <Alert.Icon />
            <Alert.Title>{TITLES[status]}</Alert.Title>
            <Alert.Description>status=&quot;{status}&quot;</Alert.Description>
          </Alert.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function AlertVariantsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['subtle', 'solid', 'outline'] as const).map((variant) => (
          <Alert.Root key={variant} variant={variant} status="success">
            <Alert.Icon />
            <Alert.Title>Changes saved</Alert.Title>
            <Alert.Description>variant=&quot;{variant}&quot;</Alert.Description>
            <Alert.CloseButton label="Dismiss" />
          </Alert.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function AlertColorsExample() {
  return (
    <Example>
      <div style={gridStyle}>
        {(['subtle', 'solid', 'outline'] as const).map((variant) => (
          <Stack key={variant} gap="sm">
            <Text as="span" size="sm" colorScheme="muted">
              {variant}
            </Text>
            {STATUSES.map((status) => (
              <Alert.Root key={status} variant={variant} status={status} size="sm">
                <Alert.Icon />
                <Alert.Title>{status}</Alert.Title>
              </Alert.Root>
            ))}
          </Stack>
        ))}
      </div>
    </Example>
  );
}

export function AlertSizesExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Alert.Root key={size} size={size} status="warning">
            <Alert.Icon />
            <Alert.Title>Storage almost full</Alert.Title>
            <Alert.Description>
              size=&quot;{size}&quot;: 92 percent of your space is used.
            </Alert.Description>
            <Alert.CloseButton label="Dismiss" />
          </Alert.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function AlertRadiusExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['none', 'sm', 'md', 'lg'] as const).map((radius) => (
          <Alert.Root key={radius} radius={radius} variant="outline">
            <Alert.Icon />
            <Alert.Title>radius=&quot;{radius}&quot;</Alert.Title>
          </Alert.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function AlertPartsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root status="success">
          <Alert.Icon />
          <Alert.Title>A title only</Alert.Title>
        </Alert.Root>
        <Alert.Root status="success">
          <Alert.Icon />
          <Alert.Description>A description only: the text sits beside the glyph.</Alert.Description>
        </Alert.Root>
        <Alert.Root status="warning">
          <Alert.Title>No Icon part, so no glyph</Alert.Title>
          <Alert.Description>The grid column of the glyph collapses to nothing.</Alert.Description>
        </Alert.Root>
        <Alert.Root status="error">
          <Alert.Icon />
          <Alert.Title asChild>
            <h3>A title that is a heading</h3>
          </Alert.Title>
          <Alert.Description>The title is rendered onto an h3 through asChild.</Alert.Description>
        </Alert.Root>
      </Stack>
    </Example>
  );
}

export function AlertIconExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root status="warning">
          <Alert.Icon />
          <Alert.Title>A direct Icon takes the Root status</Alert.Title>
        </Alert.Root>
        <Alert.Root status="warning">
          <div>
            <Alert.Icon />
          </div>
          <Alert.Title>An Icon nested in a wrapper shows the info glyph</Alert.Title>
        </Alert.Root>
        <Alert.Root status="warning">
          <div>
            <Alert.Icon status="warning" />
          </div>
          <Alert.Title>The nested Icon is given its own status</Alert.Title>
        </Alert.Root>
        <Alert.Root status="success">
          <Alert.Icon>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              focusable="false"
            >
              <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />
            </svg>
          </Alert.Icon>
          <Alert.Title>Children replace the default glyph</Alert.Title>
        </Alert.Root>
      </Stack>
    </Example>
  );
}

export function AlertDisabledExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['subtle', 'solid', 'outline'] as const).map((variant) => (
          <Alert.Root key={variant} variant={variant} status="error">
            <Alert.Icon />
            <Alert.Title>variant=&quot;{variant}&quot;, disabled close button</Alert.Title>
            <Alert.CloseButton label="Dismiss" disabled />
          </Alert.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function AlertLiveRoleExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root status="info">
          <Alert.Icon />
          <Alert.Title>No role (the default)</Alert.Title>
          <Alert.Description>
            Content, read in order. Nothing is announced when it mounts.
          </Alert.Description>
        </Alert.Root>
        <Alert.Root status="error" role="alert">
          <Alert.Icon />
          <Alert.Title>role=&quot;alert&quot;</Alert.Title>
          <Alert.Description>Assertive. Forwarded exactly as written.</Alert.Description>
        </Alert.Root>
        <Alert.Root status="success" role="status">
          <Alert.Icon />
          <Alert.Title>role=&quot;status&quot;</Alert.Title>
          <Alert.Description>Polite. Forwarded exactly as written.</Alert.Description>
        </Alert.Root>
      </Stack>
    </Example>
  );
}

export function AlertAsChildExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root asChild status="warning">
          <section aria-label="Billing notice" data-owner="my-own-element">
            <Alert.Icon status="warning" />
            <Alert.Title>Billing details expire soon</Alert.Title>
            <Alert.Description>
              The Root is your own section. It keeps your children, so the Icon is given its status.
            </Alert.Description>
          </section>
        </Alert.Root>
      </Stack>
    </Example>
  );
}

export function AlertClassNameStylingExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root>
          <Alert.Icon />
          <Alert.Title>Without a class</Alert.Title>
        </Alert.Root>
        <Alert.Root className={feedbackStyles.dashedAlert}>
          <Alert.Icon />
          <Alert.Title>With a class</Alert.Title>
        </Alert.Root>
      </Stack>
    </Example>
  );
}

export function AlertStylingExample() {
  const custom = {
    '--panux-alert-bg': 'var(--panux-warning-bg)',
    '--panux-alert-border-color': 'var(--panux-warning-solid)',
    '--panux-alert-icon-color': 'var(--panux-warning-text)',
    '--panux-alert-radius': 'var(--panux-radius-lg)',
    '--panux-alert-padding-inline': 'var(--panux-space-6)',
  } as CSSProperties;
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Alert.Root style={custom}>
          <Alert.Icon status="warning" />
          <Alert.Title>Per-instance variables</Alert.Title>
          <Alert.Description>
            The fill, the border, the glyph, the radius and the padding.
          </Alert.Description>
        </Alert.Root>
        <Alert.Root style={{ '--panux-alert-icon-size': '2rem' } as CSSProperties}>
          <Alert.Icon />
          <Alert.Title>A larger glyph</Alert.Title>
        </Alert.Root>
      </Stack>
    </Example>
  );
}
