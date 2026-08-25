import type { Meta, StoryObj } from '@storybook/react-vite';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Code } from './Code';

const meta: Meta<typeof Code> = {
  title: 'PanuxUI/Typography/Code',
  component: Code,
  argTypes: {
    variant: {
      control: 'radio',
      options: ['subtle', 'outline', 'plain'],
    },
    as: { control: 'text' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Code>;

export const Default: Story = {
  args: { children: 'panux add button' },
};

/** The real Chromatic-relevant gallery — all 3 approved variant values side by side. */
export const VariantGallery: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['subtle', 'outline', 'plain'] as const).map((variant) => (
        <Text key={variant}>
          variant={variant} — Run <Code variant={variant}>panux add button</Code> to scaffold it.
        </Text>
      ))}
    </div>
  ),
};

/**
 * Load-bearing visual proof for the D7 "font metrics inherit" decision —
 * `Code` renders at exactly the surrounding `Text`'s size at every step,
 * never its own independent size.
 */
export const InTextBySize: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
        <Text key={size} size={size}>
          size={size} — Run <Code>panux add button</Code> to scaffold it.
        </Text>
      ))}
    </div>
  ),
};

/**
 * Second load-bearing proof for D7 — `Code` inherits every `Heading`
 * level's own font metrics too, not just `Text`'s.
 */
export const InHeadingByLevel: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {([1, 2, 3, 4, 5, 6] as const).map((level) => (
        <Heading key={level} level={level}>
          level={level} — the <Code>panux</Code> CLI
        </Heading>
      ))}
    </div>
  ),
};

/**
 * D9's wrap behavior — a long, unbreakable token (a file path with no
 * natural break points) wraps onto a new line inside a narrow container
 * instead of overflowing it or being clipped.
 */
export const LongTokenInNarrowContainer: Story = {
  render: () => (
    <div style={{ width: 200, background: 'var(--panux-bg-subtle)', padding: 8 }}>
      <Text>
        Config lives at{' '}
        <Code>/very/deeply/nested/project/directory/config/settings.production.json</Code>.
      </Text>
    </div>
  ),
};

/**
 * Proves `Code` has no `truncate` axis of its own (D3) — the same
 * `<Text truncate>` wrapping pattern `Em.stories.tsx`'s/`Mark.stories.tsx`'s
 * equivalent stories use. Truncating a code fragment independently would
 * destroy its meaning and copyability, so the substitute is truncating the
 * SURROUNDING sentence instead.
 */
export const InsideTruncatedText: Story = {
  render: () => (
    <div style={{ width: 260, background: 'var(--panux-bg-subtle)', padding: 8 }}>
      <Text truncate>
        A much longer line of text than the container can fit, mentioning{' '}
        <Code>panux add button</Code> somewhere in the middle of it.
      </Text>
    </div>
  ),
};

/**
 * The `<pre><Code variant="plain">` composition (D4) — no `Pre`/`CodeBlock`
 * compound component ships in this pass; this is the documented composition
 * path for a multi-line block. `variant="plain"` removes the visible
 * padding/background/border that would otherwise conflict with `<pre>`'s
 * own block-level styling (the underlying transparent border box and
 * unchanged radius stay present but invisible; foreground is still forced
 * to `fg.default`, not inherited — see `Code.tsx`'s JSDoc).
 */
export const InsidePre: Story = {
  render: () => (
    <pre
      style={{
        background: 'var(--panux-bg-subtle)',
        padding: 16,
        borderRadius: 8,
        overflow: 'auto',
      }}
    >
      <Code variant="plain">{'function greet(name) {\n  return `Hello, ${name}!`;\n}'}</Code>
    </pre>
  ),
};

export const AsAndAsChild: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text>
        Default element: Run <Code>panux add button</Code> to scaffold it.
      </Text>
      <Text>
        Rendered with `as=&quot;samp&quot;`: Output was <Code as="samp">Build succeeded</Code>.
      </Text>
      <Text>
        Rendered onto a child via `asChild`: Run{' '}
        <Code asChild>
          <span>panux add button</span>
        </Code>{' '}
        to scaffold it.
      </Text>
    </div>
  ),
};

export const MultipleInOneParagraph: Story = {
  render: () => (
    <Text as="p">
      Rename <Code>foo.ts</Code> to <Code>bar.ts</Code>, update the import in <Code>index.ts</Code>,
      then run <Code>npm run build</Code>.
    </Text>
  ),
};
