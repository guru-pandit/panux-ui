import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { ThemeProvider } from '../ThemeProvider';
import { CloseButton } from './CloseButton';

const meta: Meta<typeof CloseButton> = {
  title: 'PanuxUI/Buttons/CloseButton',
  component: CloseButton,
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
  },
};

export default meta;

type Story = StoryObj<typeof CloseButton>;

const variants = ['solid', 'subtle', 'outline', 'ghost'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const colorSchemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const states = ['idle', 'pending', 'success', 'error'] as const;

const row: CSSProperties = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

const MinusIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 8h10" />
  </svg>
);

export const Default: Story = {
  args: { label: 'Close' },
};

/** Three sizes: each is a square at the control height, never under the target minimum. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {sizes.map((size) => (
        <CloseButton key={size} label={`Close, ${size}`} size={size} />
      ))}
    </div>
  ),
};

/** The four variants: ghost is the default. */
export const Variants: Story = {
  render: () => (
    <div style={row}>
      {variants.map((variant) => (
        <CloseButton key={variant} label={`Close, ${variant}`} variant={variant} />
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
              <CloseButton
                key={colorScheme}
                label={`${variant} ${colorScheme}`}
                variant={variant}
                size={size}
                colorScheme={colorScheme}
              />
            ))}
          </div>
        )),
      )}
    </div>
  ),
};

export const Colors: Story = {
  render: () => (
    <div style={row}>
      {colorSchemes.map((colorScheme) => (
        <CloseButton
          key={colorScheme}
          label={`Close, ${colorScheme}`}
          variant="subtle"
          colorScheme={colorScheme}
        />
      ))}
    </div>
  ),
};

export const Radii: Story = {
  render: () => (
    <div style={row}>
      {radii.map((radius) => (
        <CloseButton key={radius} label={`Radius ${radius}`} radius={radius} />
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: () => (
    <div style={row}>
      {variants.map((variant) => (
        <CloseButton key={variant} label={`Disabled ${variant}`} variant={variant} disabled />
      ))}
    </div>
  ),
};

/** A custom child replaces the built-in X. */
export const CustomGlyph: Story = {
  render: () => (
    <div style={row}>
      <CloseButton label="Collapse">
        <MinusIcon />
      </CloseButton>
      <CloseButton label="Close" />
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
            <CloseButton
              key={state}
              label="Dismiss"
              variant={variant}
              state={state}
              pendingLabel="Dismissing"
              successLabel="Dismissed"
              errorLabel="Failed"
            />
          ))}
        </div>
      ))}
    </div>
  ),
};

/**
 * A dismissible panel: the close button sits in the top-end corner (logical
 * inset, so it flips in right-to-left) and hides the panel.
 */
export const DismissiblePanel: Story = {
  render: function DismissiblePanelStory() {
    const [open, setOpen] = useState(true);
    return (
      <div style={column}>
        {open ? (
          <div
            role="region"
            aria-label="Notice"
            style={{
              position: 'relative',
              border: '1px solid currentColor',
              borderRadius: 8,
              padding: 16,
              paddingInlineEnd: 64,
              maxInlineSize: 360,
            }}
          >
            Your changes were saved.
            <CloseButton
              label="Dismiss notice"
              size="sm"
              onClick={() => setOpen(false)}
              style={{ position: 'absolute', insetBlockStart: 8, insetInlineEnd: 8 }}
            />
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)}>
            Show the notice again
          </button>
        )}
      </div>
    );
  },
};

/** Logical properties only: the square and the focus ring are the same in a right-to-left context. */
export const RTL: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={row}>
      {variants.map((variant) => (
        <CloseButton key={variant} label="إغلاق" variant={variant} />
      ))}
    </div>
  ),
};

/** The square follows the ThemeProvider density and never drops under the target minimum. */
export const Density: Story = {
  args: {
    colorScheme: 'danger',
    variant: 'solid',
  },

  render: () => (
    <div style={column}>
      {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
        <ThemeProvider key={density} density={density}>
          <div style={row}>
            {sizes.map((size) => (
              <CloseButton key={size} label={`${density} ${size}`} size={size} />
            ))}
          </div>
        </ThemeProvider>
      ))}
    </div>
  ),
};
