import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { Group } from '../Group/Group';
import { ThemeProvider } from '../ThemeProvider';
import { IconButton } from './IconButton';

const meta: Meta<typeof IconButton> = {
  title: 'PanuxUI/Buttons/IconButton',
  component: IconButton,
  argTypes: {
    label: { control: 'text' },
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

type Story = StoryObj<typeof IconButton>;

const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const states = ['idle', 'pending', 'success', 'error'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

const PlusIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M8 3v10M3 8h10" />
  </svg>
);

const BoldIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M5 3h4a2.5 2.5 0 0 1 0 5H5zM5 8h5a2.5 2.5 0 0 1 0 5H5z" />
  </svg>
);

const ItalicIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M7 3h5M4 13h5M10 3 6 13" />
  </svg>
);

const UnderlineIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M4 3v5a4 4 0 0 0 8 0V3M3 14h10" />
  </svg>
);

export const Default: Story = {
  args: { label: 'Add item', children: <PlusIcon /> },
};

/** Three sizes: each is a square at the control height, never under the target minimum. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {sizes.map((size) => (
        <IconButton key={size} label={`Add item, ${size}`} size={size}>
          <PlusIcon />
        </IconButton>
      ))}
    </div>
  ),
};

/** The Chromatic-relevant gallery: 4 variants x 5 colorSchemes x 3 sizes. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {sizes.map((size) =>
        variants.map((variant) => (
          <div key={`${size}-${variant}`} style={row}>
            {colorSchemes.map((colorScheme) => (
              <IconButton
                key={colorScheme}
                label={`${variant} ${colorScheme}`}
                variant={variant}
                size={size}
                colorScheme={colorScheme}
              >
                <PlusIcon />
              </IconButton>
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
        <IconButton key={radius} label={`Radius ${radius}`} radius={radius}>
          <PlusIcon />
        </IconButton>
      ))}
    </div>
  ),
};

/** Every lifecycle state forced through `state`: only the glyph shows, and the labels are announced. */
export const LifecycleStates: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {states.map((state) => (
            <IconButton
              key={state}
              label="Save"
              variant={variant}
              state={state}
              pendingLabel="Saving"
              successLabel="Saved"
              errorLabel="Failed"
            >
              <PlusIcon />
            </IconButton>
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
        <IconButton key={variant} label={`Disabled ${variant}`} variant={variant} disabled>
          <PlusIcon />
        </IconButton>
      ))}
      <IconButton asChild label="Disabled link" disabled variant="outline">
        <a href="/docs">
          <PlusIcon />
        </a>
      </IconButton>
    </div>
  ),
};

export const AsChildLink: Story = {
  render: () => (
    <div style={row}>
      {variants.map((variant) => (
        <IconButton key={variant} asChild label="Read the docs" variant={variant}>
          <a href="/docs">
            <PlusIcon />
          </a>
        </IconButton>
      ))}
    </div>
  ),
};

/** Logical properties only: the square and the focus ring are the same in a right-to-left context. */
export const RTL: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={row}>
      {variants.map((variant) => (
        <IconButton key={variant} label="إضافة" variant={variant}>
          <PlusIcon />
        </IconButton>
      ))}
    </div>
  ),
};

/** The square follows the ThemeProvider density and never drops under the target minimum. */
export const Density: Story = {
  render: () => (
    <div style={column}>
      {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
        <ThemeProvider key={density} density={density}>
          <div style={row}>
            {sizes.map((size) => (
              <IconButton key={size} label={`${density} ${size}`} size={size}>
                <PlusIcon />
              </IconButton>
            ))}
          </div>
        </ThemeProvider>
      ))}
    </div>
  ),
};

/** A toolbar: icon buttons in a Group with role="group" and an accessible name. */
export const Toolbar: Story = {
  render: () => (
    <Group role="group" aria-label="Text formatting">
      <IconButton label="Bold" variant="outline" colorScheme="neutral">
        <BoldIcon />
      </IconButton>
      <IconButton label="Italic" variant="outline" colorScheme="neutral">
        <ItalicIcon />
      </IconButton>
      <IconButton label="Underline" variant="outline" colorScheme="neutral">
        <UnderlineIcon />
      </IconButton>
    </Group>
  ),
};

/** A real async action: pending ring, then a check or a cross, then back to idle after `resetAfter`. */
export const AsyncAction: Story = {
  render: function AsyncActionStory() {
    const [fail, setFail] = useState(false);
    return (
      <div style={column}>
        <label>
          <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Make
          the action fail
        </label>
        <IconButton
          label="Copy link"
          onAction={() =>
            new Promise<void>((resolve, reject) =>
              setTimeout(() => (fail ? reject(new Error('failed')) : resolve()), 1200),
            )
          }
          pendingLabel="Copying"
          successLabel="Copied"
          errorLabel="Could not copy"
        >
          <PlusIcon />
        </IconButton>
      </div>
    );
  },
};
