import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Slider, type SliderRootProps } from './Slider';

const meta: Meta<typeof Slider.Root> = {
  title: 'PanuxUI/Forms/Slider',
  component: Slider.Root,
  argTypes: {
    min: { control: 'number' },
    max: { control: 'number' },
    step: { control: 'number' },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Slider.Root>;

const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = ['default', 'invalid', 'disabled', 'readOnly'] as const;

const row: CSSProperties = { display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 20 };
const cell: CSSProperties = { inlineSize: 220 };

/** One slider: Root, Track with Range, and one thumb per value, each thumb labelled. */
function Bar({ label, ...root }: SliderRootProps & { label: string }) {
  const values = root.value ?? root.defaultValue ?? [40];
  return (
    <Slider.Root defaultValue={[40]} {...root}>
      <Slider.Track>
        <Slider.Range />
      </Slider.Track>
      {values.length > 1 ? (
        <>
          <Slider.Thumb aria-label={`${label} minimum`} />
          <Slider.Thumb aria-label={`${label} maximum`} />
        </>
      ) : (
        <Slider.Thumb aria-label={label} />
      )}
    </Slider.Root>
  );
}

const stateProps = (state: (typeof states)[number]): SliderRootProps =>
  state === 'invalid'
    ? { invalid: true }
    : state === 'disabled'
      ? { disabled: true }
      : state === 'readOnly'
        ? { readOnly: true }
        : {};

export const Default: Story = {
  render: () => (
    <div style={cell}>
      <Bar label="Volume" />
    </div>
  ),
};

/** The Chromatic-relevant gallery: 3 sizes x 4 states, side by side. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {sizes.map((size) => (
        <div key={size} style={row}>
          {states.map((state) => (
            <div key={state} style={cell}>
              <Bar label={`${size} ${state}`} size={size} {...stateProps(state)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {sizes.map((size) => (
        <div key={size} style={cell}>
          <Bar label={`size ${size}`} size={size} />
        </div>
      ))}
    </div>
  ),
};

export const Colors: Story = {
  render: () => (
    <div style={row}>
      {schemes.map((colorScheme) => (
        <div key={colorScheme} style={cell}>
          <Bar label={colorScheme} colorScheme={colorScheme} />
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
          <Bar label={`radius ${radius}`} radius={radius} size="lg" />
        </div>
      ))}
    </div>
  ),
};

/** Horizontal and vertical side by side, single and range. */
export const Orientations: Story = {
  render: () => (
    <div style={row}>
      <div style={cell}>
        <Bar label="Horizontal" />
      </div>
      <div style={cell}>
        <Bar label="Horizontal range" defaultValue={[20, 70]} />
      </div>
      <Bar label="Vertical" orientation="vertical" />
      <Bar label="Vertical range" orientation="vertical" defaultValue={[20, 70]} />
    </div>
  ),
};

/** Two thumbs that never cross, with the Range between them. */
export const RangeSlider: Story = {
  render: () => (
    <div style={cell}>
      <Bar label="Price" defaultValue={[25, 75]} aria-label="Price range" />
    </div>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [value, setValue] = useState([30]);
    return (
      <div style={{ ...cell, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Bar label="Controlled" value={value} onValueChange={setValue} />
        <output>{value.join(', ')}</output>
      </div>
    );
  },
};

/** One label, one description, wired to the thumb by the Field. */
export const InField: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot>
        <FieldLabel>Volume</FieldLabel>
        <Slider.Root defaultValue={[40]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
        <FieldDescription>From 0 to 100.</FieldDescription>
      </FieldRoot>
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot invalid>
        <FieldLabel>Volume</FieldLabel>
        <Slider.Root defaultValue={[95]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
        <FieldError>Keep it under 80.</FieldError>
      </FieldRoot>
    </div>
  ),
};

/** The slider mirrors under a right-to-left direction. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={cell}>
      <Bar label="Volume" defaultValue={[30]} />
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
            <Bar label={`${theme} default`} />
          </div>
          <div style={cell}>
            <Bar label={`${theme} range`} defaultValue={[20, 70]} />
          </div>
          <div style={cell}>
            <Bar label={`${theme} invalid`} invalid />
          </div>
          <div style={cell}>
            <Bar label={`${theme} disabled`} disabled />
          </div>
        </div>
      ))}
    </div>
  ),
};
