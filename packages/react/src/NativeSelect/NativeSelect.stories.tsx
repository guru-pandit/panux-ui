import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { NativeSelect } from './NativeSelect';

const meta: Meta<typeof NativeSelect> = {
  title: 'PanuxUI/Forms/NativeSelect',
  component: NativeSelect,
  argTypes: {
    variant: { control: 'radio', options: ['outline', 'subtle'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    asChild: { control: 'boolean' },
    placeholder: { control: 'text' },
  },
};

export default meta;

type Story = StoryObj<typeof NativeSelect>;

const variants = ['outline', 'subtle'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = ['default', 'placeholder', 'invalid', 'disabled', 'readOnly', 'required'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 200 };

const options = (
  <>
    <option value="de">Germany</option>
    <option value="fr">France</option>
    <option value="it">Italy</option>
  </>
);

export const Default: Story = {
  args: { 'aria-label': 'Country', placeholder: 'Choose a country', children: options },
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
                <NativeSelect
                  aria-label={`${variant} ${size} ${state}`}
                  variant={variant}
                  size={size}
                  invalid={state === 'invalid'}
                  disabled={state === 'disabled'}
                  readOnly={state === 'readOnly'}
                  required={state === 'required'}
                  placeholder={state === 'placeholder' ? 'Choose a country' : undefined}
                  defaultValue={state === 'readOnly' ? 'fr' : undefined}
                >
                  {options}
                </NativeSelect>
              </div>
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

/** The colorScheme axis: 5 schemes x 2 variants. Tab or hover a select to see its ring and hover border. */
export const Colors: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {schemes.map((colorScheme) => (
            <div key={colorScheme} style={cell}>
              <NativeSelect
                aria-label={`${variant} ${colorScheme}`}
                variant={variant}
                colorScheme={colorScheme}
                placeholder={colorScheme}
              >
                {options}
              </NativeSelect>
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

/** Every colorScheme x state, on both variants: an invalid select is always danger, whatever the scheme. */
export const ColorsAndStates: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        schemes.map((colorScheme) => (
          <div key={`${variant}-${colorScheme}`} style={row}>
            {states.map((state) => (
              <div key={state} style={cell}>
                <NativeSelect
                  aria-label={`${variant} ${colorScheme} ${state}`}
                  variant={variant}
                  colorScheme={colorScheme}
                  invalid={state === 'invalid'}
                  disabled={state === 'disabled'}
                  readOnly={state === 'readOnly'}
                  required={state === 'required'}
                  placeholder={state === 'placeholder' ? 'Choose a country' : undefined}
                  defaultValue={state === 'readOnly' ? 'fr' : undefined}
                >
                  {options}
                </NativeSelect>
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
          <NativeSelect aria-label={radius} radius={radius} defaultValue="fr">
            {options}
          </NativeSelect>
        </div>
      ))}
    </div>
  ),
};

export const WithOptgroups: Story = {
  render: () => (
    <div style={cell}>
      <NativeSelect aria-label="Country" placeholder="Choose a country">
        <optgroup label="Europe">
          <option value="de">Germany</option>
          <option value="fr">France</option>
          <option value="it" disabled>
            Italy (unavailable)
          </option>
        </optgroup>
        <optgroup label="Asia">
          <option value="jp">Japan</option>
          <option value="kr">Korea</option>
        </optgroup>
      </NativeSelect>
    </div>
  ),
};

export const Controlled: Story = {
  render: function Render() {
    const [value, setValue] = useState('de');
    return (
      <div style={{ ...column, ...cell }}>
        <NativeSelect aria-label="Country" value={value} onValueChange={setValue}>
          {options}
        </NativeSelect>
        <output>Selected: {value}</output>
      </div>
    );
  },
};

/** One label, one description, the validation message and the placeholder rule for a required select. */
export const InField: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot required>
        <FieldLabel>Country</FieldLabel>
        <FieldDescription>Where you live.</FieldDescription>
        <NativeSelect placeholder="Choose a country">{options}</NativeSelect>
        <FieldError />
      </FieldRoot>
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot invalid>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect placeholder="Choose a country">{options}</NativeSelect>
        <FieldError>Pick a country</FieldError>
      </FieldRoot>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <div style={cell}>
      <NativeSelect asChild aria-label="As child">
        <select defaultValue="fr">{options}</select>
      </NativeSelect>
    </div>
  ),
};

/** The chevron mirrors under a right-to-left direction. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={cell}>
      <NativeSelect aria-label="Country" placeholder="Choose a country">
        {options}
      </NativeSelect>
    </div>
  ),
};

/** Rendered inside each theme, each row with its own canvas and text colour (the dark select also sets its native picker scheme). */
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
            <NativeSelect aria-label={`${theme} placeholder`} placeholder="Placeholder">
              {options}
            </NativeSelect>
          </div>
          <div style={cell}>
            <NativeSelect aria-label={`${theme} selected`} defaultValue="fr">
              {options}
            </NativeSelect>
          </div>
          <div style={cell}>
            <NativeSelect aria-label={`${theme} invalid`} invalid defaultValue="fr">
              {options}
            </NativeSelect>
          </div>
          <div style={cell}>
            <NativeSelect aria-label={`${theme} disabled`} disabled defaultValue="fr">
              {options}
            </NativeSelect>
          </div>
          <div style={cell}>
            <NativeSelect aria-label={`${theme} read-only`} readOnly defaultValue="fr">
              {options}
            </NativeSelect>
          </div>
        </div>
      ))}
    </div>
  ),
};
