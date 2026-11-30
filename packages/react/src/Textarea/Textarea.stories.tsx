import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Field } from '../Field/Field';
import { Textarea } from './Textarea';

const meta: Meta<typeof Textarea> = {
  title: 'PanuxUI/Forms/Textarea',
  component: Textarea,
  argTypes: {
    variant: { control: 'radio', options: ['outline', 'subtle'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    resize: { control: 'radio', options: ['none', 'vertical', 'horizontal', 'both'] },
    autoGrow: { control: 'boolean' },
    rows: { control: 'number' },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Textarea>;

const variants = ['outline', 'subtle'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const resizes = ['none', 'vertical', 'horizontal', 'both'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = ['default', 'invalid', 'disabled', 'readOnly', 'required'] as const;
const placements = ['stacked', 'floating', 'inline', 'inside'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 200 };

const LONG =
  'A long message that runs over several lines so the textarea has text to scroll under a label band and to grow with.\nSecond paragraph.\nThird paragraph.\nFourth paragraph.';

export const Default: Story = {
  args: { 'aria-label': 'Message', placeholder: 'Write a message', rows: 3 },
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
                <Textarea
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
              <Textarea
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

/** Every colorScheme x state, on both variants: an invalid textarea is always danger, whatever the scheme. */
export const ColorsAndStates: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        schemes.map((colorScheme) => (
          <div key={`${variant}-${colorScheme}`} style={row}>
            {states.map((state) => (
              <div key={state} style={cell}>
                <Textarea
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
          <Textarea aria-label={radius} radius={radius} defaultValue={radius} />
        </div>
      ))}
    </div>
  ),
};

/** The resize axis: drag the handle of each (none has none; autoGrow removes it where it grows). */
export const Resize: Story = {
  render: () => (
    <div style={row}>
      {resizes.map((resize) => (
        <div key={resize} style={cell}>
          <Textarea aria-label={resize} resize={resize} defaultValue={resize} />
        </div>
      ))}
    </div>
  ),
};

/** autoGrow off and on, with the same long text: on grows to fit (Chromium, Safari), off scrolls. */
export const AutoGrow: Story = {
  render: () => (
    <div style={row}>
      <div style={cell}>
        <Textarea aria-label="Fixed" defaultValue={LONG} />
      </div>
      <div style={cell}>
        <Textarea aria-label="Auto grow" autoGrow defaultValue={LONG} />
      </div>
      <div
        style={{ ...cell, ['--panux-textarea-max-block-size' as string]: '8rem' } as CSSProperties}
      >
        <Textarea aria-label="Auto grow, capped" autoGrow defaultValue={LONG} />
      </div>
    </div>
  ),
};

export const Controlled: Story = {
  render: function Render() {
    const [value, setValue] = useState('Panux');
    return (
      <div style={{ ...column, ...cell }}>
        <Textarea aria-label="Note" value={value} onValueChange={setValue} />
        <output>{value.length} characters</output>
      </div>
    );
  },
};

/** The four label placements around a Textarea. Floating and inside put the label over the first line, on a band. */
export const InsideField: Story = {
  render: () => (
    <div style={row}>
      {placements.map((labelPlacement) => (
        <div key={labelPlacement} style={{ inlineSize: 320 }}>
          <Field.Root
            labelPlacement={labelPlacement}
            validate={(value) => (value.length >= 10 ? null : 'Write at least ten characters')}
          >
            <Field.Label>Message</Field.Label>
            <Field.Description>Tell us what you need.</Field.Description>
            <Textarea placeholder="Write here" rows={3} />
            <Field.Error />
          </Field.Root>
        </div>
      ))}
    </div>
  ),
};

/** The label band follows the radius: long text scrolls under it and no square corner shows. */
export const FloatingScrolled: Story = {
  render: () => (
    <div style={row}>
      {placements
        .filter((labelPlacement) => labelPlacement === 'floating' || labelPlacement === 'inside')
        .flatMap((labelPlacement) =>
          radii.map((radius) => (
            <div key={`${labelPlacement}-${radius}`} style={cell}>
              <Field.Root labelPlacement={labelPlacement}>
                <Field.Label>{radius}</Field.Label>
                <Textarea radius={radius} defaultValue={LONG} rows={3} />
              </Field.Root>
            </div>
          )),
        )}
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={cell}>
      <Field.Root invalid>
        <Field.Label>Message</Field.Label>
        <Textarea defaultValue="Hi" />
        <Field.Error>Write at least ten characters</Field.Error>
      </Field.Root>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <div style={cell}>
      <Textarea asChild aria-label="As child">
        <textarea placeholder="A child textarea" />
      </Textarea>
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
            <Textarea aria-label={`${theme} default`} placeholder="Default" />
          </div>
          <div style={cell}>
            <Textarea aria-label={`${theme} invalid`} invalid defaultValue="Invalid" />
          </div>
          <div style={cell}>
            <Textarea aria-label={`${theme} disabled`} disabled placeholder="Disabled" />
          </div>
        </div>
      ))}
    </div>
  ),
};
