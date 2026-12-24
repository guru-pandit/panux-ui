// Live demos for progress.mdx that render in a SERVER module (no "use client"): the G5 proof, inside a
// real Next build, that `Progress` (Root, Track, Indicator, Label and ValueText, including the `useId`
// naming wired by the Root, and `asChild`) can be imported into a Server Component and rendered there.
// Progress has no context and no state: the one hook is `useId`, which a Server Component may call, so
// every demo here is plain markup. The demos that hold state (a controlled bar, a simulated upload) live in
// ProgressDemos.tsx; the pin test `serverDemos.test.ts` fails if a directive, a hook, a handler or a ref is
// added here, so the proof cannot be silenced by turning this file into a client module. The demo-source
// generator globs `app/components/*Demos.tsx`, so this file needs no extra registration (see
// scripts/generate-demo-source.mjs).
//
// Galleries sit inside one full-width `Stack`: `Example`'s preview pane is a flex-wrap container, so
// without a full-width wrapper each bar would shrink to its content width.

import { Progress } from '@panux-ui/react/progress';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import feedbackStyles from './ProgressClassNameDemo.module.css';
import { Example } from './Example';

export function ProgressUsageExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={40}>
          <Progress.Label>Uploading photos</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      </Stack>
    </Example>
  );
}

export function ProgressSizesExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Progress.Root key={size} size={size} value={60}>
            <Progress.Label>size=&quot;{size}&quot;</Progress.Label>
            <Progress.ValueText />
            <Progress.Track>
              <Progress.Indicator />
            </Progress.Track>
          </Progress.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function ProgressColorsExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        {(['accent', 'neutral', 'danger', 'success', 'warning'] as const).map((colorScheme) => (
          <Progress.Root key={colorScheme} colorScheme={colorScheme} value={65}>
            <Progress.Label>colorScheme=&quot;{colorScheme}&quot;</Progress.Label>
            <Progress.ValueText />
            <Progress.Track>
              <Progress.Indicator />
            </Progress.Track>
          </Progress.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function ProgressRadiusExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
          <Progress.Root key={radius} radius={radius} size="lg" value={55}>
            <Progress.Label>radius=&quot;{radius}&quot;</Progress.Label>
            <Progress.Track>
              <Progress.Indicator />
            </Progress.Track>
          </Progress.Root>
        ))}
      </Stack>
    </Example>
  );
}

export function ProgressStatesExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={0}>
          <Progress.Label>Empty: value=&#123;0&#125;</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root value={40}>
          <Progress.Label>Partway: value=&#123;40&#125;</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root value={100} colorScheme="success">
          <Progress.Label>Complete: value=&#123;100&#125; (data-complete)</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root value={null}>
          <Progress.Label>Unknown: value=&#123;null&#125; (data-indeterminate)</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      </Stack>
    </Example>
  );
}

export function ProgressValueTextExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root
          value={3}
          max={10}
          getValueText={(value, { max }) => `${value} of ${max} files`}
        >
          <Progress.Label>Files copied</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root value={15} min={10} max={20}>
          <Progress.Label>
            A range from 10 to 20: the default text is a percentage of it
          </Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root value={72} aria-label="Battery">
          <Progress.ValueText>72 percent charged</Progress.ValueText>
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      </Stack>
    </Example>
  );
}

export function ProgressNamingExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={40}>
          <Progress.Label>Named by a Progress.Label</Progress.Label>
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root value={40} aria-label="Named by aria-label">
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Stack gap="sm">
          <Text as="span" id="progress-naming-heading">
            Named by aria-labelledby, pointing at this text
          </Text>
          <Progress.Root value={40} aria-labelledby="progress-naming-heading">
            <Progress.Track>
              <Progress.Indicator />
            </Progress.Track>
          </Progress.Root>
        </Stack>
      </Stack>
    </Example>
  );
}

export function ProgressAsChildExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root asChild value={40} aria-label="Disk space used">
          <div data-owner="my-own-element">
            <Progress.Track>
              <Progress.Indicator />
            </Progress.Track>
          </div>
        </Progress.Root>
        <Text as="p" size="sm" colorScheme="muted">
          The Root is your own element and keeps your children: the Label and the ValueText are not
          wired for you, so the bar is named with aria-label.
        </Text>
      </Stack>
    </Example>
  );
}

export function ProgressClassNameStylingExample() {
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={60} aria-label="Plain">
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root
          value={60}
          aria-label="With a class"
          className={feedbackStyles.spacedProgress}
        >
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      </Stack>
    </Example>
  );
}

export function ProgressStylingExample() {
  const custom = {
    '--panux-progress-height': '1rem',
    '--panux-progress-track-bg': 'var(--panux-warning-bg)',
    '--panux-progress-indicator-bg': 'var(--panux-warning-text)',
    '--panux-progress-radius': 'var(--panux-radius-sm)',
  } as CSSProperties;
  return (
    <Example>
      <Stack gap="lg" style={{ width: '100%', maxInlineSize: '28rem' }}>
        <Progress.Root value={50} aria-label="Custom colors" style={custom}>
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
        <Progress.Root
          value={50}
          aria-label="Larger text"
          style={{ '--panux-progress-font-size': 'var(--panux-font-size-lg)' } as CSSProperties}
        >
          <Progress.Label>Larger label</Progress.Label>
          <Progress.ValueText />
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      </Stack>
    </Example>
  );
}
