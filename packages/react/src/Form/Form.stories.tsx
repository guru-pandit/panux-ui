import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Form } from './Form';

const meta: Meta<typeof Form.Root> = {
  title: 'PanuxUI/Forms/Form',
  component: Form.Root,
  args: { onAction: () => new Promise<void>((resolve) => setTimeout(resolve, 800)) },
  argTypes: {
    state: { control: 'radio', options: [undefined, 'idle', 'pending', 'success', 'error'] },
    resetAfter: { control: 'number' },
    // asChild needs a single <form> child, which no control can supply: it has its own docs demo.
    asChild: { control: false },
  },
};

export default meta;

type Story = StoryObj<typeof Form.Root>;

const stack: CSSProperties = { display: 'grid', gap: 16, inlineSize: 320 };
// A wrapping flex row: each 320px form keeps its width and wraps to the next line when the canvas is narrower
// (four fixed-width forms in one grid row overflowed a 1280px viewport).
const grid: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 32,
  alignItems: 'flex-start',
};
const gridStack: CSSProperties = { ...stack, maxInlineSize: '100%' };

function Fields() {
  return (
    <>
      <Field.Root required>
        <Field.Label>Email</Field.Label>
        <Input name="email" type="email" placeholder="you@example.com" />
        <Field.Description>We only use it to reply.</Field.Description>
        <Field.Error />
      </Field.Root>
      <Form.Submit>Send</Form.Submit>
    </>
  );
}

export const Default: Story = {
  render: (args) => (
    <Form.Root {...args} style={stack} pendingLabel="Sending" successLabel="Sent" errorLabel="Failed">
      <Fields />
    </Form.Root>
  ),
};

/** The Chromatic-relevant gallery: the four lifecycle states of the submit button, side by side. */
export const StateGallery: Story = {
  render: () => (
    <div style={grid}>
      {(['idle', 'pending', 'success', 'error'] as const).map((state) => (
        <Form.Root key={state} onAction={() => {}} state={state} style={gridStack} aria-label={state}>
          <Fields />
        </Form.Root>
      ))}
    </div>
  ),
};

/** A message returned from the server, applied by field name. */
export const WithServerErrors: Story = {
  render: () => (
    <Form.Root
      onAction={() => {}}
      errors={{ email: 'That address is already registered.' }}
      invalidLabel="Fix the highlighted field"
      style={stack}
    >
      <Fields />
    </Form.Root>
  ),
};

const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

/** The Form.Submit axes: every variant, colour scheme, size and radius of the submit button, then the variant by scheme grid. */
export const SubmitAxes: Story = {
  render: () => (
    <Form.Root onAction={() => {}} style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      {variants.map((variant) => (
        <Form.Submit key={variant} variant={variant}>
          {variant}
        </Form.Submit>
      ))}
      {colorSchemes.map((colorScheme) => (
        <Form.Submit key={colorScheme} colorScheme={colorScheme}>
          {colorScheme}
        </Form.Submit>
      ))}
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Form.Submit key={size} size={size}>
          {size}
        </Form.Submit>
      ))}
      {(['none', 'sm', 'md', 'lg', 'full'] as const).map((radius) => (
        <Form.Submit key={radius} radius={radius}>
          {radius}
        </Form.Submit>
      ))}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${colorSchemes.length}, auto)`,
          gap: 12,
          inlineSize: '100%',
        }}
      >
        {variants.flatMap((variant) =>
          colorSchemes.map((colorScheme) => (
            <Form.Submit key={`${variant}-${colorScheme}`} size="sm" variant={variant} colorScheme={colorScheme}>
              Submit
            </Form.Submit>
          )),
        )}
      </div>
    </Form.Root>
  ),
};
