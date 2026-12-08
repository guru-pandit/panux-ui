import type { Meta, StoryObj } from '@storybook/react-vite';
import { type CSSProperties } from 'react';
import { colorVars } from '@panux-ui/tokens';
import { Field } from '../Field/Field';
import { Radio } from './Radio';

const meta: Meta<typeof Radio.Item> = {
  title: 'PanuxUI/Forms/Radio',
  component: Radio.Item,
  argTypes: {
    variant: { control: 'radio', options: ['solid', 'outline'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    disabled: { control: 'boolean' },
    invalid: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Radio.Item>;
type ItemProps = Parameters<typeof Radio.Item>[0];

const variants = ['solid', 'outline'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = [
  'unselected',
  'selected',
  'invalid',
  'invalid selected',
  'disabled',
  'disabled selected',
] as const;

const row: CSSProperties = { display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

/** One radio on its own group, so every cell of a gallery is independent. */
function Single({
  label,
  selected,
  groupProps,
  ...props
}: Omit<ItemProps, 'value'> & {
  label?: string;
  selected?: boolean;
  groupProps?: Partial<Parameters<typeof Radio.Group>[0]>;
}) {
  return (
    <Radio.Group
      aria-label={label ?? 'Radio'}
      name={`r-${label ?? 'x'}`}
      defaultValue={selected ? 'on' : undefined}
      {...groupProps}
    >
      <Radio.Item value="on" {...props}>
        <Radio.Input />
        <Radio.Control>
          <Radio.Indicator />
        </Radio.Control>
        {label ? <Radio.Label>{label}</Radio.Label> : null}
      </Radio.Item>
    </Radio.Group>
  );
}

function stateProps(state: (typeof states)[number]) {
  switch (state) {
    case 'selected':
      return { selected: true };
    case 'invalid':
      return { invalid: true };
    case 'invalid selected':
      return { invalid: true, selected: true };
    case 'disabled':
      return { disabled: true };
    case 'disabled selected':
      return { disabled: true, selected: true };
    default:
      return {};
  }
}

export const Default: Story = {
  render: (args) => (
    <Radio.Group aria-label="Plan" name="plan" defaultValue="free">
      {['free', 'team', 'enterprise'].map((value) => (
        <Radio.Item key={value} {...args} value={value}>
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>{value}</Radio.Label>
        </Radio.Item>
      ))}
    </Radio.Group>
  ),
};

/** The Chromatic-relevant gallery: 2 variants x 3 sizes x 6 states. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        sizes.map((size) => (
          <div key={`${variant}-${size}`} style={row}>
            {states.map((state) => (
              <Single
                key={state}
                variant={variant}
                size={size}
                label={`${variant} ${size} ${state}`}
                {...stateProps(state)}
              />
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

/** The colorScheme axis: 5 schemes x 2 variants, unselected and selected. Tab or hover a ring to see its focus ring and hover edge. */
export const Colors: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        schemes.map((colorScheme) => (
          <div key={`${variant}-${colorScheme}`} style={row}>
            <Single
              variant={variant}
              colorScheme={colorScheme}
              label={`${variant} ${colorScheme} off`}
            />
            <Single
              variant={variant}
              colorScheme={colorScheme}
              selected
              label={`${variant} ${colorScheme} on`}
            />
          </div>
        )),
      )}
    </div>
  ),
};

/** Without a visible label the hit area is still the minimum target size. */
export const NoLabel: Story = {
  render: () => (
    <Radio.Group aria-label="Rating" name="rating" orientation="horizontal">
      {['1', '2', '3'].map((value) => (
        <Radio.Item key={value} value={value}>
          <Radio.Input aria-label={`Rate ${value}`} />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
        </Radio.Item>
      ))}
    </Radio.Group>
  ),
};

/** A link inside the label takes its own click and does not select the radio. */
export const LabelWithLink: Story = {
  render: () => (
    <Radio.Group aria-label="Terms" name="terms">
      <Radio.Item value="accept">
        <Radio.Input />
        <Radio.Control>
          <Radio.Indicator />
        </Radio.Control>
        <Radio.Label>
          I accept the <a href="#terms">terms of service</a>
        </Radio.Label>
      </Radio.Item>
    </Radio.Group>
  ),
};

export const Orientation: Story = {
  render: () => (
    <div style={column}>
      {(['vertical', 'horizontal'] as const).map((orientation) => (
        <Radio.Group
          key={orientation}
          aria-label={`Plan ${orientation}`}
          name={`plan-${orientation}`}
          orientation={orientation}
          defaultValue="team"
        >
          {['free', 'team', 'enterprise'].map((value) => (
            <Radio.Item key={value} value={value}>
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>{value}</Radio.Label>
            </Radio.Item>
          ))}
        </Radio.Group>
      ))}
    </div>
  ),
};

/** A read-only group stays focusable and keeps its value but blocks a change. */
export const ReadOnlyGroup: Story = {
  render: () => (
    <Radio.Group aria-label="Plan" name="plan-ro" readOnly defaultValue="team">
      {['free', 'team'].map((value) => (
        <Radio.Item key={value} value={value}>
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>{value}</Radio.Label>
        </Radio.Item>
      ))}
    </Radio.Group>
  ),
};

export const InField: Story = {
  render: () => (
    <div style={column}>
      <Field.Root>
        <Field.Label>Plan</Field.Label>
        <Radio.Group name="plan-field">
          {['free', 'team'].map((value) => (
            <Radio.Item key={value} value={value}>
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>{value}</Radio.Label>
            </Radio.Item>
          ))}
        </Radio.Group>
        <Field.Description>You can change this later.</Field.Description>
      </Field.Root>
      <Field.Root invalid>
        <Field.Label>Size</Field.Label>
        <Radio.Group name="size-field">
          {['small', 'large'].map((value) => (
            <Radio.Item key={value} value={value}>
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>{value}</Radio.Label>
            </Radio.Item>
          ))}
        </Radio.Group>
        <Field.Error>Pick a size.</Field.Error>
      </Field.Root>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <Radio.Group aria-label="As child" name="as-child">
      <Radio.Item asChild value="a">
        <div style={{ display: 'inline-flex' }}>
          <Radio.Input aria-label="As child" />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>A div as the item</Radio.Label>
        </div>
      </Radio.Item>
    </Radio.Group>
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
            <Single key={state} label={`${theme} ${state}`} {...stateProps(state)} />
          ))}
        </div>
      ))}
    </div>
  ),
};
