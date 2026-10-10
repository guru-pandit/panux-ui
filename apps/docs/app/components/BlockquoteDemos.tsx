// Live demos for blockquote.mdx. This is deliberately a SERVER module (no
// "use client"): it is the D12 proof, inside a real Next build, that
// `@panux-ui/react/blockquote` (and `heading`, `link`, `stack`, `text`, which
// all use `asChild` through `@panux-ui/core/slot`) can be imported into a
// Server Component and rendered there. `next build` (`pnpm build`) therefore
// proves both the import graph and the prerender: a hook import in a core
// subpath, or a non-null `ref` that `Slot` attaches on the server, fails the
// build. The pin test `serverDemos.test.ts` fails if a directive is added
// back, so the proof cannot be silenced by turning this file into a client
// module. Only `Example` (the preview chrome) is a client component, and only
// serialisable props cross to it. The demo-source generator globs
// `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs). See .claude/PROGRESS.md (Blockquote,
// BQ-8).
//
// Every gallery sits inside one full-width `Stack`/grid: `Blockquote.Root` is a
// block-level `<figure>` with `display: grid`, and `Example`'s preview pane is
// a flex-wrap container, so without a full-width wrapper each figure would
// shrink to its content width instead of filling the pane.
//
// No demo renders a `Blockquote.Caption` outside a `Blockquote.Root` (a
// figcaption outside a figure is invalid HTML); misuse is described in prose.

import { Blockquote } from '@panux-ui/react/blockquote';
import { Heading } from '@panux-ui/react/heading';
import { Link } from '@panux-ui/react/link';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import blockquoteClassNameStyles from './BlockquoteClassNameDemo.module.css';
import { Example } from './Example';

const sizes = ['sm', 'md', 'lg'] as const;
const variants = ['rule', 'subtle', 'plain'] as const;
const colorSchemes = ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const;

// `auto-fit` + `minmax(min(100%, ...), 1fr)`: the cells reflow to one column
// instead of overflowing a narrow viewport (390px, 400% zoom).
const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))',
  gap: 'var(--panux-space-4)',
  width: '100%',
};

export function BlockquoteUsageExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Blockquote.Root>
          <Blockquote.Content>
            <p>A quotation keeps its source in view. The caption is where that source lives.</p>
          </Blockquote.Content>
          <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquoteSizesExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        {sizes.map((size) => (
          <Blockquote.Root key={size} size={size}>
            <Blockquote.Content>
              <p>size=&quot;{size}&quot;: the quotation steps by body size.</p>
            </Blockquote.Content>
            <Blockquote.Caption>The caption sits one step smaller</Blockquote.Caption>
          </Blockquote.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function BlockquoteVariantsExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        {variants.map((variant) => (
          <Blockquote.Root key={variant} variant={variant}>
            <Blockquote.Content>
              <p>variant=&quot;{variant}&quot;: how the quotation is set off from the text around it.</p>
            </Blockquote.Content>
            <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
          </Blockquote.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function BlockquoteColorsExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        {variants.map((variant) => (
          <Stack key={variant} gap="sm" style={{ width: '100%' }}>
            <Text size="sm" colorScheme="muted">
              {variant === 'plain'
                ? 'variant="plain": draws no rule, so colorScheme changes nothing visible'
                : `variant="${variant}"`}
            </Text>
            <div style={gridStyle}>
              {colorSchemes.map((colorScheme) => (
                <Blockquote.Root key={colorScheme} variant={variant} colorScheme={colorScheme} size="sm">
                  <Blockquote.Content>
                    <p>A short quotation.</p>
                  </Blockquote.Content>
                  <Blockquote.Caption>{colorScheme}</Blockquote.Caption>
                </Blockquote.Root>
              ))}
            </div>
          </Stack>
        ))}
      </Stack>
    </Example>
  );
}

export function BlockquoteWithCaptionExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <Blockquote.Root>
          <Blockquote.Content>
            <p>No caption: the figure has no accessible name from a figcaption.</p>
          </Blockquote.Content>
        </Blockquote.Root>
        <Blockquote.Root>
          <Blockquote.Content>
            <p>Caption last in the DOM, after the quotation.</p>
          </Blockquote.Content>
          <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
        </Blockquote.Root>
        <Blockquote.Root>
          <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
          <Blockquote.Content>
            <p>Caption first in the DOM, before the quotation. The spacing is the same.</p>
          </Blockquote.Content>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquoteWithCitationExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <Blockquote.Root>
          <Blockquote.Content cite="https://example.com/field-notes/12">
            <p>The cite attribute holds a URL for machines. The visible source goes in the caption.</p>
          </Blockquote.Content>
          <Blockquote.Caption>
            — Example Author, <cite>The Field Notes</cite>
          </Blockquote.Caption>
        </Blockquote.Root>
        <Blockquote.Root>
          <Blockquote.Content lang="fr">
            <p>Le style, c&apos;est l&apos;homme même.</p>
          </Blockquote.Content>
          <Blockquote.Caption>
            Buffon, <cite lang="fr">Discours sur le style</cite>
          </Blockquote.Caption>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquoteRightToLeftExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%' }}>
        <Blockquote.Root dir="ltr" lang="en" variant="subtle">
          <Blockquote.Content>
            <p>Left to right: the rule sits on the left and the caption lines up with the text.</p>
          </Blockquote.Content>
          <Blockquote.Caption>Example Author</Blockquote.Caption>
        </Blockquote.Root>
        <Blockquote.Root dir="rtl" lang="ar" variant="subtle">
          <Blockquote.Content>
            <p>من اليمين إلى اليسار: يقع الخط على اليمين ويصطف التعليق مع النص.</p>
          </Blockquote.Content>
          <Blockquote.Caption>مؤلف توضيحي</Blockquote.Caption>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquoteAsAnotherElementExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Blockquote.Root asChild>
          <figure id="quote-as-child">
            <Blockquote.Content asChild>
              <blockquote id="quote-as-child-content" cite="https://example.com/field-notes/13">
                <p>Each part renders onto its single child and merges the child&apos;s own props.</p>
              </blockquote>
            </Blockquote.Content>
            <Blockquote.Caption asChild>
              <figcaption id="quote-as-child-caption">Example Author, The Field Notes</figcaption>
            </Blockquote.Caption>
          </figure>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquoteCompositionExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Blockquote.Root variant="subtle" colorScheme="accent">
          <Blockquote.Content>
            <p>The migration took an afternoon, and the tokens carried over without a single override.</p>
          </Blockquote.Content>
          <Blockquote.Caption>
            <Text size="sm" weight="bold">
              Ada Example
            </Text>
            , platform lead at <Link href="https://example.com">Example Co</Link>
          </Blockquote.Caption>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquotePullQuoteCompositionExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Heading level={3} size="sm">
          Field report
        </Heading>
        <Text as="p">
          The first week was spent reading. Nothing shipped, and the notes below came out of that reading.
        </Text>
        <Blockquote.Root size="lg" colorScheme="accent">
          <Blockquote.Content>
            <p>Most of the work was deciding what to leave out.</p>
          </Blockquote.Content>
          <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
        </Blockquote.Root>
        <Text as="p">
          The second week was spent cutting. The pull quote above repeats a line from this section.
        </Text>
      </Stack>
    </Example>
  );
}

export function BlockquoteClassNameStylingExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Blockquote.Root>
          <Blockquote.Content className={blockquoteClassNameStyles.italic}>
            <p>This quotation is italic through a className on Blockquote.Content.</p>
          </Blockquote.Content>
          <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}

export function BlockquoteStylingExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Blockquote.Root
          style={
            {
              '--panux-blockquote-rule-color': 'var(--panux-accent-solid)',
              '--panux-blockquote-rule-width': 'var(--panux-space-2)',
              '--panux-blockquote-background': 'var(--panux-bg-subtle)',
              '--panux-blockquote-padding': 'var(--panux-space-4)',
              '--panux-blockquote-radius': 'var(--panux-radius-lg)',
              '--panux-blockquote-font-size': 'var(--panux-font-size-lg)',
              '--panux-blockquote-caption-color': 'var(--panux-accent-text)',
            } as CSSProperties
          }
        >
          <Blockquote.Content>
            <p>Variables set once on Root reach the quotation and the caption below it.</p>
          </Blockquote.Content>
          <Blockquote.Caption>Example Author, The Field Notes</Blockquote.Caption>
        </Blockquote.Root>
      </Stack>
    </Example>
  );
}
