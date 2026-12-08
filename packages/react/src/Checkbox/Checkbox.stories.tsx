import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { colorVars } from '@panux-ui/tokens';
import { Field } from '../Field/Field';
import { Checkbox } from './Checkbox';

const meta: Meta<typeof Checkbox.Root> = {
  title: 'PanuxUI/Forms/Checkbox',
  component: Checkbox.Root,
  argTypes: {
    variant: { control: 'radio', options: ['solid', 'outline'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    invalid: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Checkbox.Root>;
type RootProps = Parameters<typeof Checkbox.Root>[0];

const variants = ['solid', 'outline'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = [
  'unchecked',
  'checked',
  'indeterminate',
  'invalid',
  'disabled',
  'disabled checked',
  'readOnly',
] as const;

const row: CSSProperties = { display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

function stateProps(state: (typeof states)[number]): Partial<RootProps> {
  switch (state) {
    case 'checked':
      return { defaultChecked: true };
    case 'indeterminate':
      return { checked: 'indeterminate', onCheckedChange: () => {} };
    case 'invalid':
      return { invalid: true };
    case 'disabled':
      return { disabled: true };
    case 'disabled checked':
      return { disabled: true, defaultChecked: true };
    case 'readOnly':
      return { readOnly: true, defaultChecked: true };
    default:
      return {};
  }
}

function Box({ label, ...props }: RootProps & { label?: string }) {
  return (
    <Checkbox.Root {...props}>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      {label ? <Checkbox.Label>{label}</Checkbox.Label> : null}
    </Checkbox.Root>
  );
}

export const Default: Story = {
  render: (args) => <Box {...args} label="Accept the terms" />,
};

/** The Chromatic-relevant gallery: 2 variants x 3 sizes x 7 states. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        sizes.map((size) => (
          <div key={`${variant}-${size}`} style={row}>
            {states.map((state) => (
              <Box key={state} variant={variant} size={size} label={state} {...stateProps(state)} />
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

/** The colorScheme axis: 5 schemes x 2 variants, unchecked, checked and indeterminate. Tab or hover a box to see its ring and hover edge. */
export const Colors: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        schemes.map((colorScheme) => (
          <div key={`${variant}-${colorScheme}`} style={row}>
            <Box variant={variant} colorScheme={colorScheme} label={`${colorScheme} off`} />
            <Box
              variant={variant}
              colorScheme={colorScheme}
              defaultChecked
              label={`${colorScheme} on`}
            />
            <Box
              variant={variant}
              colorScheme={colorScheme}
              checked="indeterminate"
              onCheckedChange={() => {}}
              label={`${colorScheme} mixed`}
            />
          </div>
        )),
      )}
    </div>
  ),
};

export const Radii: Story = {
  render: () => (
    <div style={row}>
      {radii.map((radius) => (
        <Box key={radius} radius={radius} defaultChecked label={radius} />
      ))}
    </div>
  ),
};

/** Without a visible label the hit area is still the minimum target size. */
export const NoLabel: Story = {
  render: () => (
    <div style={row}>
      {sizes.map((size) => (
        <Checkbox.Root key={size} size={size}>
          <Checkbox.Input aria-label={`Select ${size}`} />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
        </Checkbox.Root>
      ))}
    </div>
  ),
};

/** A link inside the label takes its own click and does not toggle the box. */
export const LabelWithLink: Story = {
  render: () => (
    <Checkbox.Root>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>
        I accept the <a href="#terms">terms of service</a>
      </Checkbox.Label>
    </Checkbox.Root>
  ),
};

function SelectAll() {
  const [items, setItems] = useState([true, false, false]);
  const all = items.every(Boolean);
  const some = items.some(Boolean);
  return (
    <div style={column}>
      <Box
        checked={all ? true : some ? 'indeterminate' : false}
        onCheckedChange={(next) => setItems(items.map(() => next))}
        label="Select all"
      />
      {items.map((on, index) => (
        <Box
          key={index}
          checked={on}
          onCheckedChange={(next) => setItems(items.map((v, i) => (i === index ? next : v)))}
          label={`Item ${index + 1}`}
        />
      ))}
    </div>
  );
}

/** A parent that is checked, unchecked or mixed from its children. */
export const Indeterminate: Story = {
  render: () => <SelectAll />,
};

export const Group: Story = {
  render: () => (
    <div style={column}>
      {(['vertical', 'horizontal'] as const).map((orientation) => (
        <Checkbox.Group
          key={orientation}
          aria-label={`Toppings ${orientation}`}
          name={`toppings-${orientation}`}
          orientation={orientation}
          defaultValue={['cheese']}
        >
          {['cheese', 'olives', 'peppers'].map((value) => (
            <Box key={value} value={value} label={value} />
          ))}
        </Checkbox.Group>
      ))}
    </div>
  ),
};

export const InField: Story = {
  render: () => (
    <div style={column}>
      <Field.Root>
        <Box label="Email me weekly" />
        <Field.Description>You can change this later.</Field.Description>
      </Field.Root>
      <Field.Root invalid>
        <Field.Label>Toppings</Field.Label>
        <Checkbox.Group name="t">
          {['cheese', 'olives'].map((value) => (
            <Box key={value} value={value} label={value} />
          ))}
        </Checkbox.Group>
        <Field.Error>Pick at least one.</Field.Error>
      </Field.Root>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <Checkbox.Root asChild>
      <div style={{ display: 'inline-flex' }}>
        <Checkbox.Input aria-label="As child" />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>A div as the root</Checkbox.Label>
      </div>
    </Checkbox.Root>
  ),
};

/** Dark and contrast themes side by side. */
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
          {states.map((state) => (
            <Box key={state} label={state} {...stateProps(state)} />
          ))}
        </div>
      ))}
    </div>
  ),
};
