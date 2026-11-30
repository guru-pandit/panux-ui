import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Input } from './Input';

const meta: Meta<typeof Input> = {
  title: 'PanuxUI/Forms/Input',
  component: Input,
  argTypes: {
    variant: { control: 'radio', options: ['outline', 'subtle'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    type: {
      control: 'select',
      options: [
        'text',
        'email',
        'password',
        'search',
        'tel',
        'url',
        'number',
        'date',
        'datetime-local',
        'month',
        'time',
        'week',
      ],
    },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Input>;

const variants = ['outline', 'subtle'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = ['default', 'invalid', 'disabled', 'readOnly', 'required'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 180 };

export const Default: Story = {
  args: { 'aria-label': 'Email', placeholder: 'you@example.com' },
};

/** The Chromatic-relevant gallery: 2 variants x 3 sizes x 5 states. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        sizes.map((size) => (
          <div key={`${variant}-${size}`} style={row}>
            {states.map((state) => (
              <div key={state} style={cell}>
                <Input
                  aria-label={`${variant} ${size} ${state}`}
                  variant={variant}
                  size={size}
                  invalid={state === 'invalid'}
                  disabled={state === 'disabled'}
                  readOnly={state === 'readOnly'}
                  required={state === 'required'}
                  placeholder={state}
                  defaultValue={state === 'readOnly' ? 'Read only' : undefined}
                />
              </div>
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

/** The colorScheme axis: 5 schemes x 2 variants. Tab or hover a field to see its ring and hover border. */
export const Colors: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} style={cell}>
              <Input
                aria-label={`${variant} ${colorScheme}`}
                variant={variant}
                colorScheme={colorScheme}
                placeholder={colorScheme}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** Every colorScheme x state, on both variants: an invalid input is always danger, whatever the scheme. */
export const ColorsAndStates: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        schemes.map((colorScheme) => (
          <div key={`${variant}-${colorScheme}`} style={row}>
            {states.map((state) => (
              <div key={state} style={cell}>
                <Input
                  aria-label={`${variant} ${colorScheme} ${state}`}
                  variant={variant}
                  colorScheme={colorScheme}
                  invalid={state === 'invalid'}
                  disabled={state === 'disabled'}
                  readOnly={state === 'readOnly'}
                  required={state === 'required'}
                  placeholder={state}
                  defaultValue={state === 'readOnly' ? 'Read only' : undefined}
                />
              </div>
            ))}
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
        <div key={radius} style={cell}>
          <Input aria-label={radius} radius={radius} defaultValue={radius} />
        </div>
      ))}
    </div>
  ),
};

export const Types: Story = {
  render: () => (
    <div style={column}>
      {(['text', 'email', 'password', 'search', 'tel', 'url', 'number'] as const).map((type) => (
        <div key={type} style={cell}>
          <Input aria-label={type} type={type} placeholder={type} />
        </div>
      ))}
    </div>
  ),
};

export const Controlled: Story = {
  render: function Render() {
    const [value, setValue] = useState('Panux');
    return (
      <div style={{ ...column, ...cell }}>
        <Input aria-label="Name" value={value} onValueChange={setValue} />
        <output>{value.length} characters</output>
      </div>
    );
  },
};

export const InsideField: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot
        validate={(value) => (value.includes('@') ? null : 'Enter an email address with an @')}
      >
        <FieldLabel>Email</FieldLabel>
        <FieldDescription>We never share it.</FieldDescription>
        <Input type="email" placeholder="you@example.com" />
        <FieldError />
      </FieldRoot>
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot invalid>
        <FieldLabel>Email</FieldLabel>
        <Input defaultValue="nope" />
        <FieldError>Enter an email address with an @</FieldError>
      </FieldRoot>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <div style={cell}>
      <Input asChild aria-label="As child">
        <input placeholder="A child input" />
      </Input>
    </div>
  ),
};

/** Rendered inside each theme: the edge, the placeholder, the invalid thickness and the disabled dashes. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <div
          key={theme}
          className="panux-ui-theme"
          data-theme={theme}
          style={{ ...row, padding: 12 }}
        >
          <div style={cell}>
            <Input aria-label={`${theme} default`} placeholder="Default" />
          </div>
          <div style={cell}>
            <Input aria-label={`${theme} invalid`} invalid defaultValue="Invalid" />
          </div>
          <div style={cell}>
            <Input aria-label={`${theme} disabled`} disabled placeholder="Disabled" />
          </div>
        </div>
      ))}
    </div>
  ),
};
