import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Input } from '../Input/Input';
import { NumberInput } from '../NumberInput/NumberInput';
import { Field } from './Field';

const meta: Meta<typeof Field.Root> = {
  title: 'PanuxUI/Forms/Field',
  component: Field.Root,
  argTypes: {
    labelPlacement: { control: 'radio', options: ['stacked', 'floating', 'inline', 'inside'] },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Field.Root>;

const placements = ['stacked', 'floating', 'inline', 'inside'] as const;
const states = ['empty', 'filled', 'invalid', 'disabled', 'required'] as const;
const sizes = ['sm', 'md', 'lg'] as const;

const grid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(5, minmax(200px, 1fr))',
  gap: 24,
  alignItems: 'start',
};
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 32 };

export const Default: Story = {
  render: (args) => (
    <div style={{ inlineSize: 320 }}>
      <Field.Root {...args}>
        <Field.Label>Email</Field.Label>
        <Input type="email" placeholder="you@example.com" />
        <Field.Description>We never share it.</Field.Description>
        <Field.Error>Enter a valid email address.</Field.Error>
      </Field.Root>
    </div>
  ),
};

/** The Chromatic-relevant gallery: 4 placements x {empty, filled, invalid with error, disabled, required}. */
export const PlacementGallery: Story = {
  render: () => (
    <div style={column}>
      {placements.map((labelPlacement) => (
        <div key={labelPlacement} style={grid}>
          {states.map((state) => (
            <Field.Root
              key={state}
              labelPlacement={labelPlacement}
              invalid={state === 'invalid'}
              disabled={state === 'disabled'}
              required={state === 'required'}
            >
              <Field.Label>Email ({state})</Field.Label>
              <Input
                type="email"
                placeholder="you@example.com"
                defaultValue={state === 'filled' ? 'ada@example.com' : undefined}
              />
              <Field.Description>We never share it.</Field.Description>
              <Field.Error>Enter a valid email address.</Field.Error>
            </Field.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** The floating label at every control size: resting, then floated by a value. */
export const FloatingSizes: Story = {
  render: () => (
    <div style={column}>
      {sizes.map((size) => (
        <div key={size} style={{ ...grid, gridTemplateColumns: 'repeat(3, minmax(200px, 1fr))' }}>
          <Field.Root labelPlacement="floating">
            <Field.Label>Name ({size}, empty)</Field.Label>
            <Input size={size} placeholder="Ada Lovelace" />
          </Field.Root>
          <Field.Root labelPlacement="floating">
            <Field.Label>Name ({size}, filled)</Field.Label>
            <Input size={size} placeholder="Ada Lovelace" defaultValue="Ada Lovelace" />
          </Field.Root>
          <Field.Root labelPlacement="floating">
            <Field.Label>Name ({size}, subtle)</Field.Label>
            <Input size={size} variant="subtle" placeholder="Ada Lovelace" />
          </Field.Root>
        </div>
      ))}
    </div>
  ),
};

/** Inline Fields aligned by one shared label column width, set once on the wrapper. */
export const InlineAlignment: Story = {
  render: () => (
    <div
      style={{ ...column, gap: 16, inlineSize: 560, ['--panux-field-label-inline-size' as string]: '8rem' }}
    >
      <Field.Root labelPlacement="inline" required>
        <Field.Label>Name</Field.Label>
        <Input placeholder="Ada Lovelace" />
        <Field.Description>As on your passport.</Field.Description>
      </Field.Root>
      <Field.Root labelPlacement="inline">
        <Field.Label>Email address</Field.Label>
        <Input type="email" placeholder="you@example.com" />
      </Field.Root>
      <Field.Root labelPlacement="inline" invalid>
        <Field.Label>A much longer label that wraps</Field.Label>
        <Input defaultValue="oops" />
        <Field.Error>That does not look right.</Field.Error>
      </Field.Root>
    </div>
  ),
};

/** An inline Field with a Number Input and, for reference, an Input at every size: the label text sits on the same baseline as the control text. */
export const InlineNumberInput: Story = {
  render: () => (
    <div style={{ ...column, gap: 16, inlineSize: 560 }}>
      {sizes.map((size) => (
        <div key={size} style={{ ...column, gap: 8 }}>
          <Field.Root labelPlacement="inline" data-testid={`input-${size}`}>
            <Field.Label>Name {size}</Field.Label>
            <Input size={size} defaultValue="Ada" />
          </Field.Root>
          <Field.Root labelPlacement="inline" data-testid={`number-${size}`}>
            <Field.Label>Quantity {size}</Field.Label>
            <NumberInput.Root defaultValue={2}>
              <NumberInput.Input size={size} />
              <NumberInput.Decrement />
              <NumberInput.Increment />
            </NumberInput.Root>
          </Field.Root>
        </div>
      ))}
    </div>
  ),
};

/** Inline below 28rem of container width stacks the label above the control. */
export const InlineNarrow: Story = {
  render: () => (
    <div style={{ inlineSize: 380 }}>
      <Field.Root labelPlacement="inline">
        <Field.Label>Email</Field.Label>
        <Input type="email" placeholder="you@example.com" />
        <Field.Description>Stacked in a narrow container.</Field.Description>
      </Field.Root>
    </div>
  ),
};

/** Long labels: stacked and inline wrap; floating and inside stay on one line and end in an ellipsis. */
export const LongLabels: Story = {
  render: () => (
    <div style={{ ...column, inlineSize: 260 }}>
      {placements.map((labelPlacement) => (
        <Field.Root key={labelPlacement} labelPlacement={labelPlacement} required>
          <Field.Label>A very long label that does not fit in one line</Field.Label>
          <Input placeholder="Value" />
        </Field.Root>
      ))}
    </div>
  ),
};

/** Rendered inside each theme: the label, the description, the error shape and the disabled state. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <div key={theme} className="panux-ui-theme" data-theme={theme} style={{ padding: 12 }}>
          <div style={grid}>
            {placements.map((labelPlacement) => (
              <Field.Root key={labelPlacement} labelPlacement={labelPlacement} invalid required>
                <Field.Label>{labelPlacement}</Field.Label>
                <Input defaultValue="Value" />
                <Field.Description>Help text</Field.Description>
                <Field.Error>Something is wrong</Field.Error>
              </Field.Root>
            ))}
          </div>
        </div>
      ))}
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <Field.Root asChild labelPlacement="floating">
      <section style={{ inlineSize: 320 }}>
        <Field.Label>Section root</Field.Label>
        <Input placeholder="Value" />
      </section>
    </Field.Root>
  ),
};

/**
 * An inline Field is a size container, so it takes its width from its parent and not from its
 * content. In a flex row without `flex: 1` it collapses (left, outlined in red); a definite width
 * or `flex: 1` is the fix (right). Visual regression pins the documented behaviour.
 */
export const InlineSizing: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', outline: '1px dashed crimson' }}>
        <Field.Root labelPlacement="inline" data-testid="collapsed">
          <Field.Label>Collapsed</Field.Label>
          <Input placeholder="Value" />
        </Field.Root>
      </div>
      <div style={{ display: 'flex', inlineSize: 360, outline: '1px dashed seagreen' }}>
        <Field.Root labelPlacement="inline" style={{ flex: 1 }} data-testid="sized">
          <Field.Label>With flex: 1</Field.Label>
          <Input placeholder="Value" />
        </Field.Root>
      </div>
    </div>
  ),
};
