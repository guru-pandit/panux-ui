import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { ThemeProvider } from '../ThemeProvider';
import { Button } from './Button';

const meta: Meta<typeof Button> = {
  title: 'PanuxUI/Buttons/Button',
  component: Button,
  argTypes: {
    variant: { control: 'radio', options: ['solid', 'subtle', 'outline', 'ghost'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    state: { control: 'radio', options: [undefined, 'idle', 'pending', 'success', 'error'] },
    disabled: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Button>;

const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const states = ['idle', 'pending', 'success', 'error'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

export const Default: Story = {
  args: { children: 'Save changes' },
};

/** The Chromatic-relevant gallery: 4 variants x 5 colorSchemes x 3 sizes. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {sizes.map((size) =>
        variants.map((variant) => (
          <div key={`${size}-${variant}`} style={row}>
            {colorSchemes.map((colorScheme) => (
              <Button key={colorScheme} variant={variant} size={size} colorScheme={colorScheme}>
                {variant} {colorScheme}
              </Button>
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
        <Button key={radius} radius={radius}>
          {radius}
        </Button>
      ))}
    </div>
  ),
};

/** Every lifecycle state, forced through the controlled `state` prop, with labels. */
export const LifecycleStates: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {states.map((state) => (
            <Button
              key={state}
              variant={variant}
              state={state}
              pendingLabel="Saving"
              successLabel="Saved"
              errorLabel="Failed"
            >
              Save
            </Button>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: () => (
    <div style={row}>
      {variants.map((variant) => (
        <Button key={variant} variant={variant} disabled>
          {variant}
        </Button>
      ))}
      <Button asChild disabled variant="outline">
        <a href="/docs">Disabled link</a>
      </Button>
    </div>
  ),
};

export const AsChildLink: Story = {
  render: () => (
    <div style={row}>
      {variants.map((variant) => (
        <Button key={variant} asChild variant={variant}>
          <a href="/docs">Read the docs</a>
        </Button>
      ))}
    </div>
  ),
};

const PlusIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M8 3v10M3 8h10" />
  </svg>
);

/** Icons are plain children: the svg is sized by `--panux-button-icon-size` and spaced by `gap`. */
export const WithIcon: Story = {
  render: () => (
    <div style={row}>
      {sizes.map((size) => (
        <Button key={size} size={size}>
          <PlusIcon />
          New item
        </Button>
      ))}
      <Button variant="outline" size="md">
        Next
        <PlusIcon />
      </Button>
    </div>
  ),
};

/** Logical properties only: the padding, gap and icon order follow the inline direction. */
export const RTL: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={row}>
      {variants.map((variant) => (
        <Button key={variant} variant={variant}>
          <PlusIcon />
          إضافة
        </Button>
      ))}
    </div>
  ),
};

/** The control height follows the ThemeProvider density and never drops under the target minimum. */
export const Density: Story = {
  render: () => (
    <div style={column}>
      {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
        <ThemeProvider key={density} density={density}>
          <div style={row}>
            {sizes.map((size) => (
              <Button key={size} size={size}>
                {density} {size}
              </Button>
            ))}
          </div>
        </ThemeProvider>
      ))}
    </div>
  ),
};

/** A real async action: pending, then success or error, then back to idle after `resetAfter`. */
export const AsyncAction: Story = {
  render: function AsyncActionStory() {
    const [fail, setFail] = useState(false);
    return (
      <div style={column}>
        <label>
          <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Make
          the action fail
        </label>
        <div style={row}>
          <Button
            onAction={() =>
              new Promise<void>((resolve, reject) =>
                setTimeout(() => (fail ? reject(new Error('failed')) : resolve()), 1200),
              )
            }
            pendingLabel="Saving"
            successLabel="Saved"
            errorLabel="Could not save"
            resetAfter={2000}
          >
            Save
          </Button>
        </div>
      </div>
    );
  },
};
