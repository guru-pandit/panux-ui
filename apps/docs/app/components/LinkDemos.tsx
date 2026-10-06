'use client';

// Live demos for link.mdx. Kept in its own file (not ComponentDemos.tsx)
// because ComponentDemos.tsx already imports `Link` from `next/link`, which
// would collide with `Link` from `@panux-ui/react` here. The demo-source
// generator globs `app/components/*Demos.tsx`, so this file needs no extra
// registration (see scripts/generate-demo-source.mjs).
//
// Every inline-variant `Link` sits inside a sentence and every standalone
// `Link` sits alone in its own block: a standalone link with no underline in
// running text fails axe's link-in-text-block rule, and is what the
// `standalone` variant is documented not to be used for.

import { Grid, Heading, Link, Stack, Text, VisuallyHidden } from '@panux-ui/react';
import NextLink from 'next/link';
import { Fragment, type CSSProperties } from 'react';
import { Example } from './Example';
import linkClassNameStyles from './LinkClassNameDemo.module.css';

const colorSchemes = ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const;
const variants = ['inline', 'standalone'] as const;

export function LinkUsageExample() {
  return (
    <Example>
      <Text as="p">
        Read the <Link href="/docs/components/text">Text documentation</Link> for the size scale.
      </Text>
    </Example>
  );
}

export function LinkVariantsExample() {
  return (
    <Example>
      <Stack gap="lg">
        <Stack gap="sm">
          <Text size="sm" colorScheme="muted">
            variant=&quot;inline&quot; (default), inside a sentence
          </Text>
          <Text as="p">
            Read the <Link href="/docs/components/text">Text documentation</Link> before you{' '}
            <Link href="/docs/components/heading">style a Heading</Link>.
          </Text>
        </Stack>
        <Stack gap="sm">
          <Text size="sm" colorScheme="muted">
            variant=&quot;standalone&quot;, in a navigation list
          </Text>
          <nav aria-label="Typography components">
            <Stack as="ul" gap="sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              <li>
                <Link variant="standalone" href="/docs/components/text">
                  Text
                </Link>
              </li>
              <li>
                <Link variant="standalone" href="/docs/components/heading">
                  Heading
                </Link>
              </li>
              <li>
                <Link variant="standalone" href="/docs/components/code">
                  Code
                </Link>
              </li>
            </Stack>
          </nav>
        </Stack>
      </Stack>
    </Example>
  );
}

export function LinkColorsExample() {
  return (
    <Example>
      <Grid columns={3} gap="sm" style={{ alignItems: 'baseline' }}>
        <Text size="sm" weight="bold">
          colorScheme
        </Text>
        {variants.map((variant) => (
          <Text key={variant} size="sm" weight="bold">
            {variant}
          </Text>
        ))}
        {colorSchemes.map((colorScheme) => (
          <Fragment key={colorScheme}>
            <Text size="sm" colorScheme="muted">
              {colorScheme}
            </Text>
            <Text as="p" size="sm">
              A{' '}
              <Link href="/docs/components/link" colorScheme={colorScheme}>
                {colorScheme} link
              </Link>{' '}
              in a sentence.
            </Text>
            <div>
              <Link variant="standalone" href="/docs/components/link" colorScheme={colorScheme}>
                {colorScheme} link
              </Link>
            </div>
          </Fragment>
        ))}
      </Grid>
    </Example>
  );
}

export function LinkExternalExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Explicit <code>external</code>: <Link href="https://example.com" external>example.com</Link>
        </Text>
        <Text as="p" size="sm">
          Inferred from <code>target=&quot;_blank&quot;</code>:{' '}
          <Link href="https://example.com" target="_blank">
            example.com
          </Link>
        </Text>
        <Text as="p" size="sm">
          <code>external={'{false}'}</code> on a <code>_blank</code> link:{' '}
          <Link href="https://example.com" target="_blank" external={false}>
            example.com
          </Link>
        </Text>
        <Text as="p" size="sm">
          Consumer <code>rel</code> preserved:{' '}
          <Link href="https://example.com" target="_blank" rel="noopener nofollow">
            example.com
          </Link>
        </Text>
        <Text as="p" size="sm">
          Child <code>target</code> and <code>rel</code> under <code>asChild</code>:{' '}
          <Link asChild>
            <a href="https://example.com" target="_blank" rel="noopener">
              example.com
            </a>
          </Link>
        </Text>
        <Text as="p" size="sm">
          Child <code>rel={'{undefined}'}</code> counts as not set, so <code>Link</code> adds{' '}
          <code>rel</code> itself:{' '}
          <Link asChild>
            <a href="https://example.com" target="_blank" rel={undefined}>
              example.com
            </a>
          </Link>
        </Text>
        <Text as="p" size="sm">
          Child <code>rel={'{undefined}'}</code> with a <code>rel</code> on <code>Link</code>: the{' '}
          <code>Link</code> value applies:{' '}
          <Link asChild rel="nofollow">
            <a href="https://example.com" target="_blank" rel={undefined}>
              example.com
            </a>
          </Link>
        </Text>
      </Stack>
    </Example>
  );
}

export function LinkNewTabAnnouncementExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Without an announcement:{' '}
          <Link href="https://example.com" target="_blank">
            Example
          </Link>
        </Text>
        <Text as="p" size="sm">
          With <code>VisuallyHidden</code> inside the link:{' '}
          <Link href="https://example.com" target="_blank">
            Example
            <VisuallyHidden> (opens in a new tab)</VisuallyHidden>
          </Link>
        </Text>
      </Stack>
    </Example>
  );
}

export function LinkInheritingSizeExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
          <Text key={size} as="p" size={size}>
            size=&quot;{size}&quot; — read the <Link href="/docs/components/text">Text documentation</Link>.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function LinkInHeadingExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Heading level={1} size="2xl">
          About <Link href="/docs/components/heading">Heading</Link>
        </Heading>
        <Heading level={2} size="xl">
          About <Link href="/docs/components/heading">Heading</Link>
        </Heading>
        <Heading level={3} size="lg">
          About <Link href="/docs/components/heading">Heading</Link>
        </Heading>
        <Heading level={4} size="md">
          About <Link href="/docs/components/heading">Heading</Link>
        </Heading>
        <Heading level={5} size="sm">
          About <Link href="/docs/components/heading">Heading</Link>
        </Heading>
        <Heading level={6} size="xs">
          About <Link href="/docs/components/heading">Heading</Link>
        </Heading>
      </Stack>
    </Example>
  );
}

export function LinkOnSubtleSurfaceExample() {
  const panel: CSSProperties = { padding: 16, borderRadius: 'var(--panux-radius-md)', flex: '1 1 240px' };
  return (
    <Example>
      <Stack direction="horizontal" gap="md" wrap style={{ width: '100%' }}>
        <div
          style={{
            ...panel,
            background: 'var(--panux-bg-canvas)',
            border: '1px solid var(--panux-border-default)',
          }}
        >
          <Text as="p" size="sm">
            On <code>bg.canvas</code>: an <Link href="/docs/components/link">accent link</Link> and a{' '}
            <Link href="/docs/components/link" colorScheme="danger">
              danger link
            </Link>
            .
          </Text>
        </div>
        <div style={{ ...panel, background: 'var(--panux-bg-subtle)' }}>
          <Text as="p" size="sm">
            On <code>bg.subtle</code>: an <Link href="/docs/components/link">accent link</Link> and a{' '}
            <Link href="/docs/components/link" colorScheme="danger">
              danger link
            </Link>
            .
          </Text>
        </div>
      </Stack>
    </Example>
  );
}

export function LinkRightToLeftExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <div dir="ltr" lang="en">
          <Text as="p" size="sm">
            Left to right: read the <Link href="/docs/components/link">migration guide</Link> first.
          </Text>
        </div>
        <div dir="rtl" lang="ar">
          <Text as="p" size="sm">
            من اليمين إلى اليسار: اقرأ <Link href="/docs/components/link">دليل الترحيل</Link> أولاً.
          </Text>
        </div>
      </Stack>
    </Example>
  );
}

export function LinkAsAnotherElementExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          <code>asChild</code> with a router link:{' '}
          <Link asChild>
            <NextLink href="/docs/components/text">Text</NextLink>
          </Link>
        </Text>
        <Text as="p" size="sm">
          <code>as</code> a router link component:{' '}
          <Link as={NextLink} href="/docs/components/heading">
            Heading
          </Link>
        </Text>
      </Stack>
    </Example>
  );
}

export function LinkCompositionExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: 280 }}>
        <Heading level={3} size="sm">
          Latest release
        </Heading>
        <Text as="p" size="sm">
          Link now supports an opt-in external treatment; see the{' '}
          <Link href="/docs/components/link#external-links">External Links</Link> section for the rel rules.
        </Text>
        <Link asChild variant="standalone" href="/docs/components/link">
          <Text truncate as="a" size="sm" colorScheme="accent">
            A very long link label that cannot fit on one line of this card
          </Text>
        </Link>
        <nav aria-label="Related">
          <Stack direction="horizontal" gap="md" wrap>
            <Link variant="standalone" href="/docs/components/text" colorScheme="muted">
              Text
            </Link>
            <Link variant="standalone" href="/docs/components/heading" colorScheme="muted">
              Heading
            </Link>
          </Stack>
        </nav>
      </Stack>
    </Example>
  );
}

export function LinkClassNameStylingExample() {
  return (
    <Example>
      <Text as="p">
        Read the{' '}
        <Link href="/docs/components/link" className={linkClassNameStyles.bold}>
          Link documentation
        </Link>{' '}
        first.
      </Text>
    </Example>
  );
}

export function LinkStylingExample() {
  return (
    <Example>
      <Text as="p">
        Read the{' '}
        <Link
          href="/docs/components/link"
          style={
            {
              '--panux-link-color': 'var(--panux-danger-text)',
              '--panux-link-decoration-thickness': 'var(--panux-borderwidth-thick)',
            } as CSSProperties
          }
        >
          Link documentation
        </Link>{' '}
        first.
      </Text>
    </Example>
  );
}
