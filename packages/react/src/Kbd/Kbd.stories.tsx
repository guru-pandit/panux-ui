import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Prose } from '../Prose/Prose';
import { Text } from '../Text/Text';
import { Kbd } from './Kbd';

const meta: Meta<typeof Kbd> = {
  title: 'PanuxUI/Data Display/Kbd',
  component: Kbd,
  argTypes: {
    variant: { control: 'radio', options: ['raised', 'outline', 'subtle'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    label: { control: 'text' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Kbd>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

export const Default: Story = {
  args: { children: 'Ctrl' },
};

/** All three variants side by side. */
export const Variants: Story = {
  render: () => (
    <div style={row}>
      {(['raised', 'outline', 'subtle'] as const).map((variant) => (
        <Kbd key={variant} variant={variant}>
          {variant}
        </Kbd>
      ))}
    </div>
  ),
};

/** All three sizes side by side (the font size is relative to the surrounding text). */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Kbd key={size} size={size}>
          {size}
        </Kbd>
      ))}
    </div>
  ),
};

/** Symbol keys: the symbol is hidden from assistive technology and the label is read instead. */
export const Label: Story = {
  render: () => (
    <div style={row}>
      <Kbd label="Command">⌘</Kbd>
      <Kbd label="Option">⌥</Kbd>
      <Kbd label="Shift">⇧</Kbd>
      <Kbd label="Control">⌃</Kbd>
      <Kbd label="Return">↵</Kbd>
      <Kbd label="Delete">⌫</Kbd>
      <Kbd label="Escape">⎋</Kbd>
    </div>
  ),
};

/** A combination is composed by the consumer: an outer kbd around the keys, with plain-text separators. */
export const Combination: Story = {
  render: () => (
    <div style={column}>
      <Text>
        Copy with{' '}
        <kbd>
          <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd>
        </kbd>
        .
      </Text>
      <Text>
        Open the palette with{' '}
        <kbd>
          <Kbd label="Command">⌘</Kbd>+<Kbd label="Shift">⇧</Kbd>+<Kbd>P</Kbd>
        </kbd>
        .
      </Text>
    </div>
  ),
};

/** The key follows the text size around it, at every Kbd size. */
export const InlineInText: Story = {
  render: () => (
    <div style={column}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Text key={size} size={size}>
          Text size {size}: press <Kbd size="sm">Esc</Kbd> <Kbd size="md">Esc</Kbd>{' '}
          <Kbd size="lg">Esc</Kbd> to close.
        </Text>
      ))}
    </div>
  ),
};

/** Every row sets its own canvas and text colour, so the key is judged on its own theme. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <div
          key={theme}
          className="panux-ui-theme"
          data-theme={theme}
          style={{
            ...row,
            padding: 16,
            background: colorVars.bg.canvas,
            color: colorVars.fg.default,
          }}
        >
          {(['raised', 'outline', 'subtle'] as const).map((variant) => (
            <Kbd key={variant} variant={variant}>
              {theme} {variant}
            </Kbd>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** Right to left: the keys keep their order and their symbols are never mirrored. */
export const Rtl: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={row}>
      <Text>
        اضغط{' '}
        <kbd>
          <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd>
        </kbd>{' '}
        للنسخ
      </Text>
      <Kbd label="Return">↵</Kbd>
      <Kbd label="Command">⌘</Kbd>
    </div>
  ),
};

/** Inside Prose a bare kbd and the component sit side by side. */
export const InsideProse: Story = {
  render: () => (
    <Prose>
      <p>
        A bare <kbd>kbd</kbd> element, styled by Prose, next to the component: <Kbd>Ctrl</Kbd> and{' '}
        <Kbd label="Command">⌘</Kbd>.
      </p>
    </Prose>
  ),
};
