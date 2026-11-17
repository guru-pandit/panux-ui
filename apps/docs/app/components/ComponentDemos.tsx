'use client';

import {
  Announce,
  AspectRatio,
  Bleed,
  Box,
  Button,
  Center,
  Code,
  Container,
  Em,
  Flex,
  Float,
  Grid,
  Group,
  Heading,
  Highlight,
  Mark,
  SimpleGrid,
  Stack,
  Text,
  Wrap,
} from '@panux-ui/react';
import { colorVars, staticVars } from '@panux-ui/tokens';
import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { Example } from './Example';
import codeClassNameStyles from './CodeClassNameDemo.module.css';
import emClassNameStyles from './EmClassNameDemo.module.css';
import headingClassNameStyles from './HeadingClassNameDemo.module.css';
import highlightClassNameStyles from './HighlightClassNameDemo.module.css';
import markClassNameStyles from './MarkClassNameDemo.module.css';
import textClassNameStyles from './TextClassNameDemo.module.css';

function Swatch({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: '10px 16px',
        background: 'var(--panux-accent-solid)',
        // `colorVars.fg.onAccent` (not a hand-typed `var(--panux-fg-onAccent)`
        // string) so a typo in the token name is a TypeScript error instead
        // of a silently-dropped CSS declaration — see CLAUDE.md's onAccent
        // casing bug fix.
        color: colorVars.fg.onAccent,
        borderRadius: 'var(--panux-radius-sm)',
        fontSize: 13,
      }}
    >
      {label}
    </div>
  );
}

// ---------------------------------------------------------------------------
// AspectRatio
// ---------------------------------------------------------------------------

function AspectRatioSwatch() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        background: 'var(--panux-accent-bg)',
        border: '1px dashed var(--panux-accent-border)',
        fontSize: 13,
      }}
    >
      content
    </div>
  );
}

export function AspectRatioUsageExample() {
  return (
    <Example>
      <div style={{ width: 280 }}>
        <AspectRatio ratio={16 / 9}>
          <AspectRatioSwatch />
        </AspectRatio>
      </div>
    </Example>
  );
}

export function AspectRatioRatioExample() {
  const ratios = [
    { label: '16 / 9', value: 16 / 9 },
    { label: '4 / 3', value: 4 / 3 },
    { label: '1 / 1', value: 1 },
    { label: '21 / 9', value: 21 / 9 },
  ] as const;
  return (
    <Example>
      {ratios.map(({ label, value }) => (
        <div key={label} style={{ width: 200 }}>
          <Text size="xs" colorScheme="muted">
            ratio={label}
          </Text>
          <AspectRatio ratio={value}>
            <AspectRatioSwatch />
          </AspectRatio>
        </div>
      ))}
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

export function TextUsageExample() {
  return (
    <Example>
      <Text size="sm" colorScheme="muted">
        Helper text.
      </Text>
    </Example>
  );
}

export function TextSizesExample() {
  return (
    <Example>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
        <Text key={size} size={size}>
          The container for your interface.
        </Text>
      ))}
    </Example>
  );
}

export function TextWeightsExample() {
  return (
    <Example>
      {(['regular', 'medium', 'semibold', 'bold'] as const).map((weight) => (
        <Text key={weight} weight={weight}>
          The container for your interface.
        </Text>
      ))}
    </Example>
  );
}

export function TextColorsExample() {
  return (
    <Example>
      {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
        <Text key={colorScheme} colorScheme={colorScheme}>
          The container for your interface.
        </Text>
      ))}
    </Example>
  );
}

export function TextAlignExample() {
  return (
    <Example>
      {(['start', 'center', 'end', 'justify'] as const).map((align) => (
        <div
          key={align}
          style={{ width: 220, background: 'var(--panux-bg-subtle)', padding: 8 }}
        >
          <Text as="p" align={align} size="sm">
            align=&quot;{align}&quot; — Panux UI is the container for your interface.
          </Text>
        </div>
      ))}
    </Example>
  );
}

export function TextTruncateExample() {
  return (
    <Example>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          truncate=false (default)
        </Text>
        <Text as="p">
          A much longer line of text than the container can fit on one line, truncated with an ellipsis.
        </Text>
      </div>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          truncate=true (default span — no `as` needed)
        </Text>
        <Text truncate>
          A much longer line of text than the container can fit on one line, truncated with an ellipsis.
        </Text>
      </div>
    </Example>
  );
}

export function TextLineClampExample() {
  return (
    <Example>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          lineClamp=2
        </Text>
        <Text as="p" lineClamp={2}>
          A much longer paragraph of text than the container can fit on two lines — clamped with an ellipsis on the
          final visible line instead of overflowing.
        </Text>
      </div>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          truncate AND lineClamp=2 — lineClamp wins
        </Text>
        <Text as="p" truncate lineClamp={2}>
          A much longer paragraph of text than the container can fit on two lines — clamped, not single-line
          truncated, because lineClamp takes priority.
        </Text>
      </div>
    </Example>
  );
}

export function TextAsChildExample() {
  return (
    <Example>
      <Text as="p" size="sm" colorScheme="muted">
        as=&quot;p&quot; renders a real paragraph.
      </Text>
      <Text asChild size="sm" weight="semibold" colorScheme="accent">
        <Link href="/docs/components/text">asChild renders a real &lt;a&gt;</Link>
      </Text>
    </Example>
  );
}

export function TextCompositionExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: 220 }}>
        <Text asChild size="sm" weight="medium">
          <label htmlFor="text-composition-email">Email</label>
        </Text>
        <input
          id="text-composition-email"
          type="email"
          placeholder="you@example.com"
          style={{
            padding: 8,
            borderRadius: 'var(--panux-radius-sm)',
            border: `${staticVars.borderWidth.hairline} solid var(--panux-border-default)`,
            background: 'var(--panux-bg-subtle)',
            color: 'var(--panux-fg-default)',
          }}
        />
        <Text as="p" size="sm" colorScheme="muted">
          We&apos;ll never share your email.
        </Text>
      </Stack>
    </Example>
  );
}

export function TextStylingExample() {
  return (
    <Example>
      <Text style={{ '--panux-text-color': 'var(--panux-accent-text)' } as CSSProperties}>
        Per-instance --panux-text-color override.
      </Text>
    </Example>
  );
}

export function TextClassNameStylingExample() {
  return (
    <Example>
      <Text className={textClassNameStyles.wavyUnderline}>
        className override — a real consumer stylesheet class applied on top of Text&apos;s own recipe class.
      </Text>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Heading
// ---------------------------------------------------------------------------

export function HeadingUsageExample() {
  return (
    <Example>
      <Heading level={1} size="xl">
        Page title
      </Heading>
    </Example>
  );
}

export function HeadingLevelsExample() {
  return (
    <Example>
      <Stack gap="sm">
        {([1, 2, 3, 4, 5, 6] as const).map((level) => (
          <Heading key={level} level={level}>
            Heading level {level}
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function HeadingSizesExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const).map((size) => (
          <Heading key={size} level={2} size={size}>
            Heading
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function HeadingWeightsExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['semibold', 'bold'] as const).map((weight) => (
          <Heading key={weight} level={2} weight={weight}>
            Heading
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function HeadingColorsExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
          <Heading key={colorScheme} level={2} colorScheme={colorScheme}>
            Heading
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function HeadingAlignExample() {
  return (
    <Example>
      {/*
        Unlike Text, `align` works natively on Heading's default rendered
        element — <h1>-<h6> are `display: block` by default, so `text-align`
        already applies to Heading's own block box (see Heading.tsx's
        `align` JSDoc). No `as` prop exists on Heading, and none is needed.
      */}
      {(['start', 'center', 'end', 'justify'] as const).map((align) => (
        <div
          key={align}
          style={{ width: 220, background: 'var(--panux-bg-subtle)', padding: 8 }}
        >
          <Heading level={3} size="sm" align={align}>
            align=&quot;{align}&quot;
          </Heading>
        </div>
      ))}
    </Example>
  );
}

export function HeadingTruncateExample() {
  return (
    <Example>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          truncate=false (default)
        </Text>
        <Heading level={3} size="sm">
          A much longer heading than the container can fit on one line, truncated with an ellipsis.
        </Heading>
      </div>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          truncate=true
        </Text>
        <Heading level={3} size="sm" truncate>
          A much longer heading than the container can fit on one line, truncated with an ellipsis.
        </Heading>
      </div>
    </Example>
  );
}

export function HeadingLineClampExample() {
  return (
    <Example>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          lineClamp=2
        </Text>
        <Heading level={3} size="sm" lineClamp={2}>
          A much longer heading than the container can fit on two lines — clamped with an ellipsis on the final
          visible line instead of overflowing.
        </Heading>
      </div>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm" colorScheme="muted">
          truncate AND lineClamp=2 — lineClamp wins
        </Text>
        <Heading level={3} size="sm" truncate lineClamp={2}>
          A much longer heading than the container can fit on two lines — clamped, not single-line truncated,
          because lineClamp takes priority.
        </Heading>
      </div>
    </Example>
  );
}

export function HeadingLevelAndSizeExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm" colorScheme="muted">
          A document-correct {'level={4}'} styled as the largest heading on the page.
        </Text>
        <Heading level={4} size="2xl">
          Getting Started
        </Heading>
      </Stack>
    </Example>
  );
}

export function HeadingAsChildExample() {
  return (
    <Example>
      <Heading level={3} size="sm">
        Default — a real &lt;h3&gt;
      </Heading>
      <Heading asChild level={3} size="sm" colorScheme="accent">
        <Link href="/docs/components/heading">asChild renders a real &lt;a&gt;</Link>
      </Heading>
    </Example>
  );
}

export function HeadingCompositionExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: 260 }}>
        <Heading level={1} size="lg">
          Getting Started
        </Heading>
        <Text as="p" size="sm" colorScheme="muted">
          A document-correct h1, styled smaller than a hero heading elsewhere on the page — semantic level and
          visual size are independent.
        </Text>
      </Stack>
    </Example>
  );
}

export function HeadingStylingExample() {
  return (
    <Example>
      <Heading
        level={3}
        size="sm"
        style={{ '--panux-heading-color': 'var(--panux-accent-text)' } as CSSProperties}
      >
        Per-instance --panux-heading-color override.
      </Heading>
    </Example>
  );
}

export function HeadingClassNameStylingExample() {
  return (
    <Example>
      <Heading level={3} size="sm" className={headingClassNameStyles.wideUppercase}>
        className override — a real consumer stylesheet class applied on top of Heading&apos;s own recipe class.
      </Heading>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Em
// ---------------------------------------------------------------------------

export function EmUsageExample() {
  return (
    <Example>
      <Text as="p">
        Panux is the <Em>container</Em> for your interface.
      </Text>
    </Example>
  );
}

export function EmInTextBySizeExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
          <Text key={size} as="p" size={size}>
            size=&quot;{size}&quot; — Panux is the <Em>container</Em> for your interface.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function EmInTextByColorSchemeExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
          <Text key={colorScheme} as="p" colorScheme={colorScheme}>
            colorScheme=&quot;{colorScheme}&quot; — Panux is the <Em>container</Em> for your interface.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function EmInTextByWeightExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['regular', 'medium', 'semibold', 'bold'] as const).map((weight) => (
          <Text key={weight} as="p" weight={weight}>
            weight=&quot;{weight}&quot; — Panux is the <Em>container</Em> for your interface.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function EmInHeadingExample() {
  return (
    <Example>
      <Stack gap="sm">
        {([1, 2, 3, 4, 5, 6] as const).map((level) => (
          <Heading key={level} level={level} size="sm">
            level={level} — Panux is the <Em>container</Em> for your interface.
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function EmVsVisualItalicExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Semantic — <Em>stress emphasis</Em>, a real <code>&lt;em&gt;</code>.
        </Text>
        <Text as="p" size="sm">
          Visual only —{' '}
          <span style={{ fontStyle: 'italic' }}>italic styling</span>, a <code>&lt;span&gt;</code> with no emphasis
          semantics.
        </Text>
      </Stack>
    </Example>
  );
}

export function EmTruncatedTextExample() {
  return (
    <Example>
      <div style={{ width: 220 }}>
        <Text truncate>
          A much longer line than fits its container, with <Em>emphasis</Em> somewhere in the middle of it.
        </Text>
      </div>
    </Example>
  );
}

export function EmNestedExample() {
  return (
    <Example>
      <Text as="p">
        <Em>
          outer <Em>inner</Em> outer
        </Em>
      </Text>
    </Example>
  );
}

export function EmAsAndAsChildExample() {
  return (
    <Example>
      <Text as="p" size="sm">
        Default element — Panux is the <Em>container</Em> for your interface.
      </Text>
      <Text as="p" size="sm">
        Rendered with <code>as=&quot;cite&quot;</code> — Panux is the <Em as="cite">container</Em> for your
        interface.
      </Text>
      <Text as="p" size="sm">
        Rendered onto a child via <code>asChild</code> — Panux is the{' '}
        <Em asChild>
          <cite>container</cite>
        </Em>{' '}
        for your interface.
      </Text>
    </Example>
  );
}

export function EmCompositionExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: 280 }}>
        <Heading level={2} size="md">
          Release notes
        </Heading>
        <Text as="p" size="sm">
          This update is <Em>backwards compatible</Em> with the previous major version. It is{' '}
          <Text as="strong" weight="bold">
            not
          </Text>{' '}
          compatible with the version before that — use <Em>backwards compatible</Em> for stress emphasis, and{' '}
          <code>{'as="strong"'}</code> for importance.
        </Text>
      </Stack>
    </Example>
  );
}

export function EmClassNameStylingExample() {
  return (
    <Example>
      <Text as="p">
        Panux is the <Em className={emClassNameStyles.accentColor}>container</Em> for your interface.
      </Text>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Mark
// ---------------------------------------------------------------------------

export function MarkUsageExample() {
  return (
    <Example>
      <Text as="p">
        Searching for &quot;container&quot; found 3 results — for example, Panux is the <Mark>container</Mark> for
        your interface.
      </Text>
    </Example>
  );
}

export function MarkColorsExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['neutral', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
          <Text key={colorScheme} as="p" size="sm">
            colorScheme=&quot;{colorScheme}&quot; — Panux is the{' '}
            <Mark colorScheme={colorScheme}>container</Mark> for your interface.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function MarkInTextBySizeExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
          <Text key={size} as="p" size={size}>
            size=&quot;{size}&quot; — Panux is the <Mark>container</Mark> for your interface.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function MarkInTextByWeightExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['regular', 'medium', 'semibold', 'bold'] as const).map((weight) => (
          <Text key={weight} as="p" weight={weight}>
            weight=&quot;{weight}&quot; — Panux is the <Mark>container</Mark> for your interface.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function MarkInHeadingExample() {
  return (
    <Example>
      <Stack gap="sm">
        {([1, 2, 3, 4, 5, 6] as const).map((level) => (
          <Heading key={level} level={level} size="sm">
            level={level} — Panux is the <Mark>container</Mark> for your interface.
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function MarkAnnounceExample() {
  return (
    <Example>
      <Text as="p" size="sm">
        Without <code>announce</code> — 3 results for &quot;container&quot;: Panux is the{' '}
        <Mark>container</Mark> for your interface.
      </Text>
      <Text as="p" size="sm">
        With <code>announce</code> (visually identical — inspect the accessible name to see the difference) — 3
        results for &quot;container&quot;: Panux is the{' '}
        <Mark announce={{ start: 'highlighted match, ', end: ', end of match' }}>container</Mark> for your
        interface.
      </Text>
    </Example>
  );
}

export function MarkMultipleInParagraphExample() {
  return (
    <Example>
      <Text as="p">
        Searching for &quot;container&quot; found <Mark colorScheme="warning">container</Mark> in the title,{' '}
        <Mark colorScheme="warning">container</Mark> in the description, and one related match:{' '}
        <Mark colorScheme="accent">containers</Mark>.
      </Text>
    </Example>
  );
}

export function MarkInsideTruncatedTextExample() {
  return (
    <Example>
      <div style={{ width: 240 }}>
        <Text truncate>
          A much longer line of text than the container can fit, with <Mark>a highlighted term</Mark> somewhere in
          the middle of it.
        </Text>
      </div>
    </Example>
  );
}

export function MarkAsAndAsChildExample() {
  return (
    <Example>
      <Text as="p" size="sm">
        Default element — Panux is the <Mark>container</Mark> for your interface.
      </Text>
      <Text as="p" size="sm">
        Rendered with <code>as=&quot;span&quot;</code> — Panux is the <Mark as="span">container</Mark> for your
        interface.
      </Text>
      <Text as="p" size="sm">
        Rendered onto a child via <code>asChild</code> — Panux is the{' '}
        <Mark asChild>
          <span>container</span>
        </Mark>{' '}
        for your interface.
      </Text>
    </Example>
  );
}

export function MarkCompositionExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: 280 }}>
        <Heading level={2} size="md">
          Search results
        </Heading>
        <Text as="p" size="sm" colorScheme="muted">
          3 results for &quot;container&quot;
        </Text>
        <Text as="p" size="sm">
          Panux is the{' '}
          <Mark announce={{ start: 'match, ', end: ', end match' }}>container</Mark> for your interface.
        </Text>
      </Stack>
    </Example>
  );
}

export function MarkClassNameStylingExample() {
  return (
    <Example>
      <Text as="p">
        Panux is the <Mark className={markClassNameStyles.underline}>container</Mark> for your interface.
      </Text>
    </Example>
  );
}

export function MarkStylingExample() {
  return (
    <Example>
      <Text as="p">
        Panux is the{' '}
        <Mark
          style={
            {
              '--panux-mark-background': 'var(--panux-accent-solid)',
              '--panux-mark-color': colorVars.fg.onAccent,
            } as CSSProperties
          }
        >
          container
        </Mark>{' '}
        for your interface.
      </Text>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Code
// ---------------------------------------------------------------------------

export function CodeUsageExample() {
  return (
    <Example>
      <Text as="p">
        Run <Code>npm install</Code> to install dependencies.
      </Text>
    </Example>
  );
}

export function CodeVariantsExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['subtle', 'outline', 'plain'] as const).map((variant) => (
          <Text key={variant} as="p" size="sm">
            variant=&quot;{variant}&quot; — run <Code variant={variant}>panux add button</Code> to scaffold it.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function CodeInTextBySizeExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
          <Text key={size} as="p" size={size}>
            size=&quot;{size}&quot; — run <Code>panux add button</Code> to scaffold it.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function CodeInHeadingExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Heading level={1} size="2xl">
          The <Code>panux</Code> CLI
        </Heading>
        <Heading level={2} size="xl">
          The <Code>panux</Code> CLI
        </Heading>
        <Heading level={3} size="lg">
          The <Code>panux</Code> CLI
        </Heading>
        <Heading level={4} size="md">
          The <Code>panux</Code> CLI
        </Heading>
        <Heading level={5} size="sm">
          The <Code>panux</Code> CLI
        </Heading>
        <Heading level={6} size="xs">
          The <Code>panux</Code> CLI
        </Heading>
      </Stack>
    </Example>
  );
}

export function CodeLongTokenWrappingExample() {
  return (
    <Example>
      <div style={{ width: 220 }}>
        <Text as="p" size="sm">
          Config lives at{' '}
          <Code>/very/deeply/nested/project/directory/config/settings.production.json</Code>.
        </Text>
      </div>
    </Example>
  );
}

export function CodeInsideTruncatedTextExample() {
  return (
    <Example>
      <div style={{ width: 260 }}>
        <Text truncate>
          A much longer line of text than the container can fit, mentioning <Code>panux add button</Code> somewhere
          in the middle.
        </Text>
      </div>
    </Example>
  );
}

export function CodeInsidePreExample() {
  return (
    <Example>
      <pre
        tabIndex={0}
        style={{
          margin: 0,
          background: 'var(--panux-bg-subtle)',
          padding: 16,
          borderRadius: 'var(--panux-radius-md)',
          overflow: 'auto',
        }}
      >
        <Code variant="plain">{'function greet(name) {\n  return `Hello, ${name}!`;\n}'}</Code>
      </pre>
    </Example>
  );
}

export function CodeAsAndAsChildExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Default element — run <Code>panux add button</Code> to scaffold it.
        </Text>
        <Text as="p" size="sm">
          Rendered with <code>as=&quot;samp&quot;</code> — output was <Code as="samp">Build succeeded</Code>.
        </Text>
        <Text as="p" size="sm">
          Rendered onto a child via <code>asChild</code> — run{' '}
          <Code asChild>
            <span>panux add button</span>
          </Code>{' '}
          to scaffold it.
        </Text>
      </Stack>
    </Example>
  );
}

export function CodeCompositionExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: 320 }}>
        <Heading level={2} size="md">
          Installation
        </Heading>
        <Text as="p" size="sm">
          Run <Code>npm install @panux-ui/react</Code>, then import the component you need:
        </Text>
        <pre
          tabIndex={0}
          style={{
            margin: 0,
            background: 'var(--panux-bg-subtle)',
            padding: 12,
            borderRadius: 'var(--panux-radius-md)',
            overflow: 'auto',
          }}
        >
          <Code variant="plain">{"import { Button } from '@panux-ui/react';"}</Code>
        </pre>
      </Stack>
    </Example>
  );
}

export function CodeClassNameStylingExample() {
  return (
    <Example>
      <Text as="p">
        Run <Code className={codeClassNameStyles.strong}>panux add button</Code> to scaffold it.
      </Text>
    </Example>
  );
}

export function CodeStylingExample() {
  return (
    <Example>
      <Text as="p">
        Run{' '}
        <Code
          style={
            {
              '--panux-code-background': 'var(--panux-accent-solid)',
              '--panux-code-color': colorVars.fg.onAccent,
            } as CSSProperties
          }
        >
          panux add button
        </Code>{' '}
        to scaffold it.
      </Text>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Highlight
// ---------------------------------------------------------------------------

export function HighlightUsageExample() {
  return (
    <Example>
      <Text as="p">
        <Highlight query="container">Panux is the container for your interface.</Highlight>
      </Text>
    </Example>
  );
}

export function HighlightQueryExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Single hit — <Highlight query="fox">the quick fox jumps</Highlight>
        </Text>
        <Text as="p" size="sm">
          Multiple hits, same term — <Highlight query="fox">a fox and a fox</Highlight>
        </Text>
        <Text as="p" size="sm">
          No match — <Highlight query="zebra">the quick fox jumps</Highlight>
        </Text>
        <Text as="p" size="sm">
          Query equals the whole string — <Highlight query="hello world">hello world</Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightMultipleQueryTermsExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Several terms, each its own hit —{' '}
          <Highlight query={['quick', 'fox', 'lazy', 'dog']}>
            The quick brown fox jumps over the lazy dog.
          </Highlight>
        </Text>
        <Text as="p" size="sm">
          Longest term wins at the same position —{' '}
          <Highlight query={['cat', 'catalog']}>the catalog is here, not the cat</Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightCaseSensitivityExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          caseSensitive=false (default) —{' '}
          <Highlight query="Fox">the quick fox jumps over the FOX and one real Fox.</Highlight>
        </Text>
        <Text as="p" size="sm">
          caseSensitive=true —{' '}
          <Highlight query="Fox" caseSensitive>
            the quick fox jumps over the FOX and one real Fox.
          </Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightColorsExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['neutral', 'accent', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
          <Text key={colorScheme} as="p" size="sm">
            colorScheme=&quot;{colorScheme}&quot; —{' '}
            <Highlight query="container" colorScheme={colorScheme}>
              Panux is the container for your interface.
            </Highlight>
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function HighlightSpecialCharactersExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Query contains <code>.</code> and <code>+</code>, matched literally —{' '}
          <Highlight query="C++">Panux is written in C++ and TypeScript.</Highlight>
        </Text>
        <Text as="p" size="sm">
          Query contains <code>$</code>, matched literally —{' '}
          <Highlight query="$5.00">Starter tier is $5.00 per month.</Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightAdjacentAndOverlappingMatchesExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Contiguous matches merge into a single <code>&lt;mark&gt;</code> —{' '}
          <Highlight query={['data', 'base']}>A database is not the same as a data lake.</Highlight>
        </Text>
        <Text as="p" size="sm">
          Overlapping terms — leftmost match wins, the overlapping tail is not separately highlighted —{' '}
          <Highlight query={['ab', 'bc']}>abc xyz</Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightNoMatchExample() {
  return (
    <Example>
      <Text as="p">
        <Highlight query="zzz-not-present">Panux is the container for your interface.</Highlight>
      </Text>
    </Example>
  );
}

export function HighlightInTextBySizeExample() {
  return (
    <Example>
      <Stack gap="sm">
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
          <Text key={size} as="p" size={size}>
            size=&quot;{size}&quot; —{' '}
            <Highlight query="container">Panux is the container for your interface.</Highlight>
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function HighlightInHeadingExample() {
  return (
    <Example>
      <Stack gap="sm">
        {([1, 2, 3, 4, 5, 6] as const).map((level) => (
          <Heading key={level} level={level} size="sm">
            level={level} — <Highlight query="container">Panux is the container for your interface.</Highlight>
          </Heading>
        ))}
      </Stack>
    </Example>
  );
}

export function HighlightAnnounceExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Without <code>announce</code> —{' '}
          <Highlight query={['quick', 'fox']}>the quick brown fox jumps</Highlight>
        </Text>
        <Text as="p" size="sm">
          With <code>announce</code> (visually identical — every hit gets the SAME boundary pair; inspect the
          accessible name to see the difference) —{' '}
          <Highlight query={['quick', 'fox']} announce={{ start: 'match: ', end: ' :end' }}>
            the quick brown fox jumps
          </Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightInsideTruncatedTextExample() {
  return (
    <Example>
      <div style={{ width: 240 }}>
        <Text truncate>
          <Highlight query="highlighted term">
            A much longer line of text than the container can fit, with a highlighted term somewhere in the
            middle of it.
          </Highlight>
        </Text>
      </div>
    </Example>
  );
}

export function HighlightAsAnotherElementExample() {
  return (
    <Example>
      <Stack gap="sm">
        <Text as="p" size="sm">
          Default element (<code>span</code>) —{' '}
          <Highlight query="container">Panux is the container for your interface.</Highlight>
        </Text>
        {/* `Text asChild` composes Text's size/color tokens onto the element
            Highlight itself renders (its own `as="p"`) — Highlight paints no
            color of its own by design (every pixel comes from the Mark
            elements it generates), so without a token-bearing ancestor this
            line would only get whatever foreground `Example` supplies, not
            Text's own size/colour tokens. Nesting a plain `<Text as="p">`
            around it isn't an option here — that would double-nest two
            `<p>` elements. */}
        <Text asChild size="sm">
          <Highlight as="p" query="container">
            Rendered with as=&quot;p&quot;: Panux is the container for your interface.
          </Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightCompositionExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: 280 }}>
        <Heading level={2} size="md">
          Search results
        </Heading>
        <Text as="p" size="sm" colorScheme="muted">
          3 results for &quot;container&quot;
        </Text>
        <Text as="p" size="sm">
          <Highlight query="container" announce={{ start: 'match, ', end: ', end match' }}>
            Panux is the container for your interface.
          </Highlight>
        </Text>
      </Stack>
    </Example>
  );
}

export function HighlightClassNameStylingExample() {
  return (
    <Example>
      <Text as="p">
        Panux is the{' '}
        <Highlight query="container" className={highlightClassNameStyles.frame}>
          container
        </Highlight>{' '}
        for your interface.
      </Text>
    </Example>
  );
}

export function HighlightStylingExample() {
  return (
    <Example>
      <Text as="p">
        <Highlight
          query={['container', 'interface']}
          style={
            {
              '--panux-mark-background': 'var(--panux-accent-solid)',
              '--panux-mark-color': colorVars.fg.onAccent,
            } as CSSProperties
          }
        >
          Panux is the container for your interface.
        </Highlight>
      </Text>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Stack
// ---------------------------------------------------------------------------

export function StackUsageExample() {
  return (
    <Example>
      <Stack direction="horizontal" gap="md" align="center">
        <Swatch label="Avatar" />
        <Text>Name</Text>
      </Stack>
    </Example>
  );
}

export function StackDirectionExample() {
  return (
    <Example>
      {(['vertical', 'horizontal'] as const).map((direction) => (
        <Stack key={direction} direction={direction} gap="sm">
          <Swatch label="One" />
          <Swatch label="Two" />
          <Swatch label="Three" />
        </Stack>
      ))}
    </Example>
  );
}

export function StackGapExample() {
  return (
    <Example>
      <Stack gap="lg">
        {(['none', 'sm', 'md', 'lg'] as const).map((gap) => (
          <Stack key={gap} direction="horizontal" gap={gap}>
            <Swatch label="One" />
            <Swatch label="Two" />
          </Stack>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Container
// ---------------------------------------------------------------------------

function ContainerSwatch({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        background: 'var(--panux-accent-bg)',
        // Explicit pairing for `--panux-accent-bg` (status.accent[2]) rather
        // than inheriting the ambient text color — `accent.bg` is only
        // contrast-proven against `accent.text` (status.accent[10], also used
        // by PageHeaderControls' beta badge), not against the `--panux-fg-*`
        // family that `Example` supplies to previews.
        color: 'var(--panux-accent-text)',
        border: '1px dashed var(--panux-accent-border)',
        padding: 12,
        fontSize: 13,
      }}
    >
      {children}
    </div>
  );
}

export function ContainerUsageExample() {
  return (
    <Example>
      <Container size="md">
        <ContainerSwatch>Page content</ContainerSwatch>
      </Container>
    </Example>
  );
}

export function ContainerSizesExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%' }}>
        {(['sm', 'md', 'lg', 'xl', 'full'] as const).map((size) => (
          <Container key={size} size={size}>
            <ContainerSwatch>size=&quot;{size}&quot;</ContainerSwatch>
          </Container>
        ))}
      </Stack>
    </Example>
  );
}

export function ContainerGuttersExample() {
  return (
    <Example>
      <Container size="sm" style={{ background: 'var(--panux-bg-subtle)' }}>
        <Stack gap="sm">
          {/* Same explicit accent-bg/accent-text pairing as ContainerSwatch
              above — see that function's comment; this is a separate inline
              swatch, not a ContainerSwatch instance, so it carries the pair
              itself. */}
          <div style={{ background: 'var(--panux-accent-bg)', color: 'var(--panux-accent-text)', padding: 8, fontSize: 13 }}>
            Regular content sits inside the gutter (space.4 inline padding).
          </div>
          <Bleed>
            <div style={{ background: 'var(--panux-accent-solid)', color: colorVars.fg.onAccent, padding: 8, fontSize: 13 }}>
              Bleed cancels the container&apos;s inline padding — full width.
            </div>
          </Bleed>
        </Stack>
      </Container>
    </Example>
  );
}

export function ContainerAsChildExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%' }}>
        <Container as="section" size="sm">
          <ContainerSwatch>{'as="section"'}</ContainerSwatch>
        </Container>
        <Container asChild size="sm">
          <Link
            href="/docs/components/container"
            style={{
              display: 'block',
              width: '100%',
              boxSizing: 'border-box',
              background: 'var(--panux-accent-bg)',
              border: '1px dashed var(--panux-accent-border)',
              padding: 12,
              fontSize: 13,
              color: 'var(--panux-accent-text)',
            }}
          >
            asChild → renders a real &lt;a&gt;
          </Link>
        </Container>
      </Stack>
    </Example>
  );
}

export function ContainerStylingExample() {
  return (
    <Example>
      <Container
        size="sm"
        style={{ paddingLeft: 'var(--panux-space-2)', paddingRight: 'var(--panux-space-2)' }}
      >
        <ContainerSwatch>inline style override — tighter gutter</ContainerSwatch>
      </Container>
    </Example>
  );
}

export function ContainerCompositionExample() {
  return (
    <Example>
      <Box as="section" style={{ width: '100%', background: 'var(--panux-bg-subtle)' }}>
        <Container size="sm" style={{ paddingTop: 16, paddingBottom: 16 }}>
          <Stack gap="sm">
            <Heading level={2} size="md">
              Page title
            </Heading>
            <Text size="sm" colorScheme="muted">
              Page content.
            </Text>
          </Stack>
        </Container>
      </Box>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Center
// ---------------------------------------------------------------------------

export function CenterUsageExample() {
  return (
    <Example>
      <Center style={{ width: 200, height: 100, background: 'var(--panux-accent-bg)', borderRadius: 'var(--panux-radius-sm)' }}>
        <Swatch label="centered" />
      </Center>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Box
// ---------------------------------------------------------------------------

export function BoxUsageExample() {
  return (
    <Example>
      <Box
        as="section"
        style={{
          padding: 16,
          background: 'var(--panux-accent-bg)',
          border: '1px solid var(--panux-accent-border)',
          borderRadius: 'var(--panux-radius-sm)',
          fontSize: 13,
        }}
      >
        {'<section>'}
      </Box>
    </Example>
  );
}

export function BoxAsExample() {
  return (
    <Example>
      {(['div', 'section', 'article', 'span'] as const).map((tag) => (
        <Box
          key={tag}
          as={tag}
          style={{
            padding: 16,
            background: 'var(--panux-accent-bg)',
            border: '1px solid var(--panux-accent-border)',
            borderRadius: 'var(--panux-radius-sm)',
            fontSize: 13,
          }}
        >
          {`<${tag}>`}
        </Box>
      ))}
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Flex
// ---------------------------------------------------------------------------

export function FlexUsageExample() {
  return (
    <Example>
      <Flex gap="md" align="center">
        <Swatch label="Avatar" />
        <Text>Name</Text>
      </Flex>
    </Example>
  );
}

export function FlexDirectionExample() {
  return (
    <Example>
      <Stack gap="md">
        {(['row', 'column', 'row-reverse', 'column-reverse'] as const).map((direction) => (
          <Stack key={direction} gap="sm" direction="horizontal" align="center">
            <Text size="xs" colorScheme="muted">
              {direction}
            </Text>
            <Flex direction={direction} gap="sm">
              <Swatch label="One" />
              <Swatch label="Two" />
              <Swatch label="Three" />
            </Flex>
          </Stack>
        ))}
      </Stack>
    </Example>
  );
}

export function FlexJustifyExample() {
  return (
    <Example>
      <Stack gap="sm" style={{ width: '100%' }}>
        {(['start', 'center', 'end', 'between', 'around', 'evenly'] as const).map((justify) => (
          <Flex
            key={justify}
            justify={justify}
            style={{ width: '100%', background: 'var(--panux-bg-subtle)', padding: 8 }}
          >
            <Swatch label="One" />
            <Swatch label="Two" />
          </Flex>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------

function GridCell({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: 12,
        textAlign: 'center',
        background: 'var(--panux-accent-bg)',
        border: '1px dashed var(--panux-accent-border)',
        fontSize: 13,
      }}
    >
      {label}
    </div>
  );
}

export function GridUsageExample() {
  return (
    <Example>
      <Grid columns={3} gap="md" style={{ width: '100%' }}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <GridCell key={n} label={String(n)} />
        ))}
      </Grid>
    </Example>
  );
}

export function GridColumnsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {([2, 3, 4] as const).map((columns) => (
          <Grid key={columns} columns={columns} gap="sm" style={{ width: '100%' }}>
            {Array.from({ length: columns * 2 }, (_, i) => (
              <GridCell key={i} label={`columns=${columns}`} />
            ))}
          </Grid>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// SimpleGrid
// ---------------------------------------------------------------------------

export function SimpleGridUsageExample() {
  return (
    <Example>
      <SimpleGrid columns={3} gap="md" style={{ width: '100%' }}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <GridCell key={n} label={String(n)} />
        ))}
      </SimpleGrid>
    </Example>
  );
}

export function SimpleGridColumnsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {([2, 3, 4] as const).map((columns) => (
          <SimpleGrid key={columns} columns={columns} gap="sm" style={{ width: '100%' }}>
            {Array.from({ length: columns * 2 }, (_, i) => (
              <GridCell key={i} label={`columns=${columns}`} />
            ))}
          </SimpleGrid>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Group
// ---------------------------------------------------------------------------

function Chip({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: '6px 12px',
        background: 'var(--panux-accent-solid)',
        color: colorVars.fg.onAccent,
        borderRadius: 999,
        fontSize: 13,
      }}
    >
      {label}
    </div>
  );
}

export function GroupUsageExample() {
  return (
    <Example>
      <Group>
        <Chip label="Cancel" />
        <Chip label="Save" />
      </Group>
    </Example>
  );
}

export function GroupGapExample() {
  return (
    <Example>
      <Stack gap="md">
        {(['none', 'sm', 'md', 'lg'] as const).map((gap) => (
          <Group key={gap} gap={gap}>
            <Chip label="One" />
            <Chip label="Two" />
          </Group>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Wrap
// ---------------------------------------------------------------------------

const wrapTags = ['React', 'TypeScript', 'Vanilla Extract', 'Accessibility', 'Design Tokens'];

export function WrapUsageExample() {
  return (
    <Example>
      <Wrap gap="sm" style={{ maxWidth: 280 }}>
        {wrapTags.map((tag) => (
          <Chip key={tag} label={tag} />
        ))}
      </Wrap>
    </Example>
  );
}

export function WrapGapExample() {
  return (
    <Example>
      <Stack gap="md">
        {(['none', 'sm', 'md', 'lg'] as const).map((gap) => (
          <Wrap key={gap} gap={gap} style={{ maxWidth: 240 }}>
            {wrapTags.slice(0, 3).map((tag) => (
              <Chip key={tag} label={tag} />
            ))}
          </Wrap>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Bleed
// ---------------------------------------------------------------------------

export function BleedUsageExample() {
  return (
    <Example>
      <Box style={{ padding: 24, background: 'var(--panux-bg-subtle)', width: '100%' }}>
        <Bleed style={{ background: 'var(--panux-accent-solid)', color: colorVars.fg.onAccent, padding: 12, fontSize: 13 }}>
          Full-bleed content
        </Bleed>
      </Box>
    </Example>
  );
}

export function BleedInlineExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['none', 'sm', 'md', 'lg'] as const).map((inline) => (
          <Box key={inline} style={{ padding: 24, background: 'var(--panux-bg-subtle)', width: '100%' }}>
            <Bleed
              inline={inline}
              style={{ background: 'var(--panux-accent-solid)', color: colorVars.fg.onAccent, padding: 12, fontSize: 13 }}
            >
              inline=&quot;{inline}&quot;
            </Bleed>
          </Box>
        ))}
      </Stack>
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Float
// ---------------------------------------------------------------------------

function FloatAnchor({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        position: 'relative',
        width: 56,
        height: 56,
        borderRadius: '50%',
        background: 'var(--panux-accent-bg)',
        border: '1px dashed var(--panux-accent-border)',
      }}
    >
      {children}
    </div>
  );
}

function FloatDot() {
  return (
    <div
      style={{
        width: 12,
        height: 12,
        borderRadius: '50%',
        background: 'var(--panux-accent-solid)',
        border: '2px solid var(--panux-bg-canvas)',
      }}
    />
  );
}

export function FloatUsageExample() {
  return (
    <Example>
      <FloatAnchor>
        <Float placement="top-end">
          <FloatDot />
        </Float>
      </FloatAnchor>
    </Example>
  );
}

export function FloatPlacementExample() {
  return (
    <Example>
      {(['top-start', 'top-end', 'bottom-start', 'bottom-end'] as const).map((placement) => (
        <FloatAnchor key={placement}>
          <Float placement={placement}>
            <FloatDot />
          </Float>
        </FloatAnchor>
      ))}
    </Example>
  );
}

// ---------------------------------------------------------------------------
// Announce
// ---------------------------------------------------------------------------

// Docs scaffolding, not part of the Announce API: a live region is visually
// hidden by design, so a sighted reader sees nothing happen. This reads the
// region's real text content (MutationObserver) so the demos can show what the
// region holds right now, including when `clearAfter` empties it. Its setter is
// passed as the `ref` of <Announce>, whose ref points at the hidden <span>.
function useRegionText() {
  const [node, setNode] = useState<HTMLSpanElement | null>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    if (!node) return undefined;
    const read = () => setText(node.textContent ?? '');
    read();
    const observer = new MutationObserver(read);
    observer.observe(node, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [node]);
  return { regionRef: setNode, regionText: text };
}

const announceCellStyle: CSSProperties = {
  display: 'grid',
  gap: 'var(--panux-space-2)',
  alignContent: 'start',
  minWidth: 200,
  flex: '1 1 200px',
};

const announceButtonStyle: CSSProperties = {
  justifySelf: 'start',
};

export function AnnounceUsageExample() {
  const [count, setCount] = useState(0);
  const { regionRef, regionText } = useRegionText();
  return (
    <Example>
      <div style={announceCellStyle}>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setCount(count + 1)}
        >
          Save draft
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {regionText === '' ? '(empty)' : `"${regionText}"`}
        </Text>
        <Announce ref={regionRef}>{count === 0 ? '' : `Draft saved (${count})`}</Announce>
      </div>
    </Example>
  );
}

export function AnnouncePolitenessExample() {
  const [politeCount, setPoliteCount] = useState(0);
  const [assertiveCount, setAssertiveCount] = useState(0);
  const polite = useRegionText();
  const assertive = useRegionText();
  return (
    <Example>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          politeness=&quot;polite&quot;
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setPoliteCount(politeCount + 1)}
        >
          Announce politely
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {polite.regionText === '' ? '(empty)' : `"${polite.regionText}"`}
        </Text>
        <Announce ref={polite.regionRef} politeness="polite">
          {politeCount === 0 ? '' : `Polite message ${politeCount}`}
        </Announce>
      </div>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          politeness=&quot;assertive&quot;
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setAssertiveCount(assertiveCount + 1)}
        >
          Announce assertively
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {assertive.regionText === '' ? '(empty)' : `"${assertive.regionText}"`}
        </Text>
        <Announce ref={assertive.regionRef} politeness="assertive">
          {assertiveCount === 0 ? '' : `Assertive message ${assertiveCount}`}
        </Announce>
      </div>
    </Example>
  );
}

export function AnnounceClearAfterExample() {
  const [shortCount, setShortCount] = useState(0);
  const [defaultCount, setDefaultCount] = useState(0);
  const [neverCount, setNeverCount] = useState(0);
  const short = useRegionText();
  const byDefault = useRegionText();
  const never = useRegionText();
  return (
    <Example>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          clearAfter=&#123;2000&#125;
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setShortCount(shortCount + 1)}
        >
          Announce
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {short.regionText === '' ? '(empty)' : `"${short.regionText}"`}
        </Text>
        <Announce ref={short.regionRef} clearAfter={2000}>
          {shortCount === 0 ? '' : `Cleared after 2 s (${shortCount})`}
        </Announce>
      </div>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          default (7000 ms)
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setDefaultCount(defaultCount + 1)}
        >
          Announce
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {byDefault.regionText === '' ? '(empty)' : `"${byDefault.regionText}"`}
        </Text>
        <Announce ref={byDefault.regionRef}>
          {defaultCount === 0 ? '' : `Cleared after 7 s (${defaultCount})`}
        </Announce>
      </div>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          clearAfter=&#123;0&#125; (never)
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setNeverCount(neverCount + 1)}
        >
          Announce
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {never.regionText === '' ? '(empty)' : `"${never.regionText}"`}
        </Text>
        <Announce ref={never.regionRef} clearAfter={0}>
          {neverCount === 0 ? '' : `Never cleared (${neverCount})`}
        </Announce>
      </div>
    </Example>
  );
}

export function AnnounceSameMessageExample() {
  const [sameCount, setSameCount] = useState(0);
  const [changedCount, setChangedCount] = useState(0);
  const same = useRegionText();
  const changed = useRegionText();
  return (
    <Example>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          Same string every time
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setSameCount(sameCount + 1)}
        >
          Press ({sameCount})
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {same.regionText === '' ? '(empty)' : `"${same.regionText}"`}
        </Text>
        <Announce ref={same.regionRef} clearAfter={0}>
          {sameCount === 0 ? '' : 'Saved'}
        </Announce>
      </div>
      <div style={announceCellStyle}>
        <Text as="p" size="sm">
          New string every time
        </Text>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          style={announceButtonStyle}
          onClick={() => setChangedCount(changedCount + 1)}
        >
          Press ({changedCount})
        </Button>
        <Text as="p" size="sm" aria-hidden="true">
          Live region holds: {changed.regionText === '' ? '(empty)' : `"${changed.regionText}"`}
        </Text>
        <Announce ref={changed.regionRef} clearAfter={0}>
          {changedCount === 0 ? '' : `Saved (${changedCount})`}
        </Announce>
      </div>
    </Example>
  );
}
