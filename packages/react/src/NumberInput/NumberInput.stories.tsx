import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
  type NumberInputInputProps,
  type NumberInputRootProps,
} from './NumberInput';

const meta: Meta<typeof NumberInputRoot> = {
  title: 'PanuxUI/Forms/NumberInput',
  component: NumberInputRoot,
  argTypes: {
    min: { control: 'number' },
    max: { control: 'number' },
    step: { control: 'number' },
    locale: { control: 'text' },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof NumberInputRoot>;

const variants = ['outline', 'subtle'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = ['default', 'empty', 'invalid', 'disabled', 'readOnly', 'atMax'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 200 };

/** One number input: Root, Input and the two steppers, the look axes on the Input. */
function Spinner({
  label,
  root,
  input,
  children,
}: {
  label: string;
  root?: NumberInputRootProps;
  input?: NumberInputInputProps;
  children?: ReactNode;
}) {
  return (
    <NumberInputRoot defaultValue={5} {...root}>
      <NumberInputInput aria-label={label} {...input} />
      <NumberInputDecrement />
      <NumberInputIncrement />
      {children}
    </NumberInputRoot>
  );
}

const stateProps = (state: (typeof states)[number]): NumberInputRootProps =>
  state === 'empty'
    ? { defaultValue: null }
    : state === 'invalid'
      ? { invalid: true }
      : state === 'disabled'
        ? { disabled: true }
        : state === 'readOnly'
          ? { readOnly: true }
          : state === 'atMax'
            ? { max: 5 }
            : {};

export const Default: Story = {
  render: () => (
    <div style={cell}>
      <Spinner label="Quantity" root={{ min: 0, max: 20 }} />
    </div>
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
              <div key={state} style={cell}>
                <Spinner
                  label={`${variant} ${size} ${state}`}
                  root={stateProps(state)}
                  input={{ variant, size, placeholder: state === 'empty' ? 'Quantity' : undefined }}
                />
              </div>
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

export const Colors: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} style={cell}>
              <Spinner label={`${variant} ${colorScheme}`} input={{ variant, colorScheme }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Radii: Story = {
  render: () => (
    <div style={row}>
      {radii.map((radius) => (
        <div key={radius} style={cell}>
          <Spinner label={`radius ${radius}`} input={{ radius }} />
        </div>
      ))}
    </div>
  ),
};

/** A percent and a currency format, a grouped German locale and a fractional step. */
export const Formats: Story = {
  render: () => (
    <div style={row}>
      <div style={cell}>
        <Spinner
          label="Percent"
          root={{
            defaultValue: 0.25,
            step: 0.05,
            min: 0,
            max: 1,
            formatOptions: { style: 'percent' },
          }}
        />
      </div>
      <div style={cell}>
        <Spinner
          label="Price"
          root={{
            defaultValue: 19.9,
            step: 0.1,
            formatOptions: { style: 'currency', currency: 'EUR' },
            locale: 'de-DE',
          }}
        />
      </div>
      <div style={cell}>
        <Spinner
          label="Distance"
          root={{ defaultValue: 1250, step: 50, formatOptions: { useGrouping: true } }}
        />
      </div>
    </div>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [value, setValue] = useState<number | null>(3);
    return (
      <div style={{ ...cell, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Spinner label="Controlled" root={{ value, onValueChange: setValue, min: 0, max: 10 }} />
        <output>{value === null ? 'empty' : value}</output>
      </div>
    );
  },
};

/** One label, one description, wired to the input by the Field. */
export const InField: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot>
        <FieldLabel>Quantity</FieldLabel>
        <NumberInputRoot defaultValue={2} min={1} max={10}>
          <NumberInputInput />
          <NumberInputDecrement />
          <NumberInputIncrement />
        </NumberInputRoot>
        <FieldDescription>Between 1 and 10.</FieldDescription>
      </FieldRoot>
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot invalid>
        <FieldLabel>Quantity</FieldLabel>
        <NumberInputRoot defaultValue={10} max={10}>
          <NumberInputInput />
          <NumberInputDecrement />
          <NumberInputIncrement />
        </NumberInputRoot>
        <FieldError>At most 10</FieldError>
      </FieldRoot>
    </div>
  ),
};

/** Consumer children replace the default glyphs; the steppers keep their behaviour. */
export const CustomSteppers: Story = {
  render: () => (
    <div style={cell}>
      <NumberInputRoot defaultValue={2}>
        <NumberInputInput aria-label="Custom steppers" />
        <NumberInputDecrement aria-label="Fewer">-</NumberInputDecrement>
        <NumberInputIncrement aria-label="More">+</NumberInputIncrement>
      </NumberInputRoot>
    </div>
  ),
};

/** The steppers swap sides under a right-to-left direction. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={cell}>
      <Spinner label="Quantity" />
    </div>
  ),
};

/** Rendered inside each theme, each row with its own canvas and text colour. */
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
            padding: 12,
            background: colorVars.bg.canvas,
            color: colorVars.fg.default,
          }}
        >
          <div style={cell}>
            <Spinner label={`${theme} default`} />
          </div>
          <div style={cell}>
            <Spinner label={`${theme} subtle`} input={{ variant: 'subtle' }} />
          </div>
          <div style={cell}>
            <Spinner label={`${theme} invalid`} root={{ invalid: true }} />
          </div>
          <div style={cell}>
            <Spinner label={`${theme} disabled`} root={{ disabled: true }} />
          </div>
          <div style={cell}>
            <Spinner label={`${theme} at max`} root={{ max: 5 }} />
          </div>
        </div>
      ))}
    </div>
  ),
};
