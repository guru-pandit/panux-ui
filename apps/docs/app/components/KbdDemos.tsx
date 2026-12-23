// Live demos for kbd.mdx. A SERVER module (no "use client"), like BlockquoteDemos.tsx:
// Kbd has no context and no state, so it imports the hook-free `@panux-ui/core/slot` and
// `@panux-ui/core/visually-hidden` subpaths only, and the Next build of this page proves
// that a Server Component can render it, `asChild` and `label` included.
// No pin test covers this file; the Next build is the proof (a hook or handler here fails it).
//
// Every gallery sits inside one full-width `Stack`: `Example`'s preview pane is a
// flex-wrap container, so without a full-width wrapper each row would shrink to its
// content width.

import { DataList } from '@panux-ui/react/data-list';
import { Kbd } from '@panux-ui/react/kbd';
import { Prose } from '@panux-ui/react/prose';
import { Stack } from '@panux-ui/react/stack';
import { Text } from '@panux-ui/react/text';
import type { CSSProperties } from 'react';
import dataDisplayStyles from './DataDisplayClassNameDemo.module.css';
import { Example } from './Example';

export function KbdUsageExample() {
  return (
    <Example>
      <Text as="p">
        Press <Kbd>Esc</Kbd> to close the panel.
      </Text>
    </Example>
  );
}

export function KbdSizesExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <Text as="p" key={size}>
            size=&quot;{size}&quot;: <Kbd size={size}>Esc</Kbd> <Kbd size={size}>Ctrl</Kbd>{' '}
            <Kbd size={size}>Enter</Kbd>
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function KbdVariantsExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Text as="p">
          {(['raised', 'outline', 'subtle'] as const).map((variant) => (
            <span key={variant}>
              <Kbd variant={variant}>{variant}</Kbd>{' '}
            </span>
          ))}
        </Text>
        <Text
          as="p"
          style={{
            padding: 'var(--panux-space-3)',
            background: 'var(--panux-accent-bg)',
            borderRadius: 'var(--panux-radius-md)',
          }}
        >
          {(['raised', 'outline', 'subtle'] as const).map((variant) => (
            <span key={variant}>
              <Kbd variant={variant}>{variant}</Kbd>{' '}
            </span>
          ))}
        </Text>
      </Stack>
    </Example>
  );
}

export function KbdWithLabelExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Text as="p">
          <Kbd label="Command">⌘</Kbd> <Kbd label="Option">⌥</Kbd> <Kbd label="Shift">⇧</Kbd>{' '}
          <Kbd label="Control">⌃</Kbd> <Kbd label="Return">↵</Kbd> <Kbd label="Delete">⌫</Kbd>{' '}
          <Kbd label="Escape">⎋</Kbd>
        </Text>
        <Text as="p" size="sm" colorScheme="muted">
          A screen reader reads Command, Option, Shift, Control, Return, Delete and Escape. Without
          a label it reads the bare symbols, which many screen readers read badly or skip.
        </Text>
      </Stack>
    </Example>
  );
}

export function KbdCombinationExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Text as="p">
          Copy with{' '}
          <kbd>
            <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd>
          </kbd>
          .
        </Text>
        <Text as="p">
          Open the palette with{' '}
          <kbd>
            <Kbd label="Command">⌘</Kbd>+<Kbd label="Shift">⇧</Kbd>+<Kbd>P</Kbd>
          </kbd>
          .
        </Text>
      </Stack>
    </Example>
  );
}

export function KbdInTextExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((textSize) => (
          <Text as="p" key={textSize} size={textSize}>
            Text size {textSize}: press <Kbd>Esc</Kbd> to close.
          </Text>
        ))}
      </Stack>
    </Example>
  );
}

export function KbdInsideProseExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <Prose>
          <p>
            A bare <kbd>kbd</kbd> element, styled by Prose, next to the component: <Kbd>Ctrl</Kbd>{' '}
            and <Kbd label="Command">⌘</Kbd>.
          </p>
          <p>
            A combination inside Prose: the outer element opts out with <code>data-prose-ignore</code>
            , so only the inner keys are drawn as keys:{' '}
            <kbd data-prose-ignore="">
              <Kbd>Ctrl</Kbd>+<Kbd>K</Kbd>
            </kbd>
            .
          </p>
        </Prose>
      </div>
    </Example>
  );
}

export function KbdRightToLeftExample() {
  return (
    <Example>
      <Stack gap="md" style={{ width: '100%' }}>
        <Text as="p" dir="ltr" lang="en">
          Left to right: press{' '}
          <kbd>
            <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd>
          </kbd>{' '}
          or <Kbd label="Return">↵</Kbd>.
        </Text>
        <Text as="p" dir="rtl" lang="ar">
          اضغط{' '}
          <kbd>
            <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd>
          </kbd>{' '}
          أو <Kbd label="Return">↵</Kbd> للنسخ
        </Text>
      </Stack>
    </Example>
  );
}

export function KbdAsAnotherElementExample() {
  return (
    <Example>
      <Text as="p">
        Press{' '}
        <Kbd asChild label="Escape">
          <kbd id="kbd-as-child">⎋</kbd>
        </Kbd>{' '}
        to leave.
      </Text>
    </Example>
  );
}

export function KbdCompositionExample() {
  return (
    <Example>
      <div style={{ width: '100%' }}>
        <DataList.Root orientation="horizontal" variant="divided" size="sm">
          <DataList.Item>
            <DataList.Label>Open the palette</DataList.Label>
            <DataList.Value>
              <kbd>
                <Kbd label="Command">⌘</Kbd>+<Kbd>K</Kbd>
              </kbd>
            </DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Close the panel</DataList.Label>
            <DataList.Value>
              <Kbd>Esc</Kbd>
            </DataList.Value>
          </DataList.Item>
          <DataList.Item>
            <DataList.Label>Move between tabs</DataList.Label>
            <DataList.Value>
              <Kbd label="Left arrow">←</Kbd> <Kbd label="Right arrow">→</Kbd>
            </DataList.Value>
          </DataList.Item>
        </DataList.Root>
      </div>
    </Example>
  );
}

export function KbdClassNameStylingExample() {
  return (
    <Example>
      <Text as="p">
        Press <Kbd className={dataDisplayStyles.keyCap}>Esc</Kbd> to close.
      </Text>
    </Example>
  );
}

export function KbdStylingExample() {
  return (
    <Example>
      <Text as="p">
        Press{' '}
        <Kbd
          style={
            {
              '--panux-kbd-background': 'var(--panux-accent-bg)',
              '--panux-kbd-color': 'var(--panux-accent-text)',
              '--panux-kbd-border-color': 'var(--panux-accent-solid)',
              '--panux-kbd-radius': 'var(--panux-radius-md)',
              '--panux-kbd-padding-inline': 'var(--panux-space-2)',
            } as CSSProperties
          }
        >
          Enter
        </Kbd>{' '}
        to confirm.
      </Text>
    </Example>
  );
}
