import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { SegmentedControl, type SegmentedControlRootProps } from './SegmentedControl';

const meta: Meta<typeof SegmentedControl.Root> = {
  title: 'PanuxUI/Forms/SegmentedControl',
  component: SegmentedControl.Root,
  argTypes: {
    variant: { control: 'radio', options: ['solid', 'outline'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    invalid: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof SegmentedControl.Root>;

const variants = ['solid', 'outline'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = [
  'default',
  'nothing selected',
  'invalid',
  'disabled',
  'read only',
  'one disabled segment',
] as const;

const row: CSSProperties = { display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 320 };

const ListIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
  >
    <path d="M3 4h10M3 8h10M3 12h10" />
  </svg>
);
const GridIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
  >
    <path d="M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z" />
  </svg>
);
const BoardIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
  >
    <path d="M3 3h3v10H3zM10 3h3v6h-3z" />
  </svg>
);

/** One segmented control of three text segments, named by its `aria-label`. */
function Views({
  label = 'View',
  ...root
}: SegmentedControlRootProps & { label?: string; disabledItem?: string }) {
  const { disabledItem, ...rest } = root as SegmentedControlRootProps & { disabledItem?: string };
  return (
    <SegmentedControl.Root name={label} aria-label={label} defaultValue="list" {...rest}>
      <SegmentedControl.Item value="list">List</SegmentedControl.Item>
      <SegmentedControl.Item value="grid" disabled={disabledItem === 'grid'}>
        Grid
      </SegmentedControl.Item>
      <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
    </SegmentedControl.Root>
  );
}

const stateProps = (
  state: (typeof states)[number],
): Partial<SegmentedControlRootProps> & { disabledItem?: string } => {
  switch (state) {
    case 'nothing selected':
      return { defaultValue: '' };
    case 'invalid':
      return { invalid: true };
    case 'disabled':
      return { disabled: true };
    case 'read only':
      return { readOnly: true };
    case 'one disabled segment':
      return { disabledItem: 'grid' };
    default:
      return {};
  }
};

export const Default: Story = {
  args: {
    radius: 'full',
  },

  render: (args) => (
    <SegmentedControl.Root name="view" aria-label="View" defaultValue="list" {...args}>
      <SegmentedControl.Item value="list">List</SegmentedControl.Item>
      <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
    </SegmentedControl.Root>
  ),
};

/** The Chromatic-relevant gallery: 2 variants x 3 sizes x 6 states, every axis side by side. */
export const VariantGallery: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) =>
        sizes.map((size) => (
          <div key={`${variant}-${size}`} style={row}>
            {states.map((state) => (
              <Views
                key={state}
                label={`${variant} ${size} ${state}`}
                variant={variant}
                size={size}
                {...stateProps(state)}
              />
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
        <Views key={radius} label={`radius ${radius}`} radius={radius} />
      ))}
    </div>
  ),
};

/** Every colour scheme, in both looks. */
export const Schemes: Story = {
  render: () => (
    <div style={column}>
      {variants.map((variant) => (
        <div key={variant} style={row}>
          {schemes.map((colorScheme) => (
            <Views
              key={colorScheme}
              label={`${variant} ${colorScheme}`}
              variant={variant}
              colorScheme={colorScheme}
            />
          ))}
        </div>
      ))}
    </div>
  ),
};

/** Icon-only segments carry an aria-label; icon plus text names itself. */
export const Icons: Story = {
  render: () => (
    <div style={row}>
      <SegmentedControl.Root name="icons-only" aria-label="Layout" defaultValue="list">
        <SegmentedControl.Item value="list" aria-label="List">
          <ListIcon />
        </SegmentedControl.Item>
        <SegmentedControl.Item value="grid" aria-label="Grid">
          <GridIcon />
        </SegmentedControl.Item>
        <SegmentedControl.Item value="board" aria-label="Board">
          <BoardIcon />
        </SegmentedControl.Item>
      </SegmentedControl.Root>
      <SegmentedControl.Root
        name="icons-text"
        aria-label="Layout with text"
        defaultValue="grid"
        variant="outline"
      >
        <SegmentedControl.Item value="list">
          <ListIcon />
          List
        </SegmentedControl.Item>
        <SegmentedControl.Item value="grid">
          <GridIcon />
          Grid
        </SegmentedControl.Item>
        <SegmentedControl.Item value="board">
          <BoardIcon />
          Board
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    </div>
  ),
};

/** The strip stacks its segments in a column; the block slides along the block axis. */
export const Vertical: Story = {
  render: () => (
    <div style={row}>
      {variants.map((variant) => (
        <Views
          key={variant}
          label={`vertical ${variant}`}
          orientation="vertical"
          variant={variant}
        />
      ))}
    </div>
  ),
};

/** A wide Root shares its width between the segments. */
export const FullWidth: Story = {
  render: () => (
    <div style={{ inlineSize: 480 }}>
      <Views label="full width" style={{ inlineSize: '100%' }} />
    </div>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [value, setValue] = useState('grid');
    return (
      <div style={column}>
        <Views label="Controlled" value={value} onValueChange={setValue} />
        <output>Selected: {value}</output>
      </div>
    );
  },
};

/** One label, one description and the validation message; the group is named by the Field label, with no second label. */
export const InField: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot required>
        <FieldLabel>View</FieldLabel>
        <FieldDescription>How rows are shown.</FieldDescription>
        <SegmentedControl.Root name="view">
          <SegmentedControl.Item value="list">List</SegmentedControl.Item>
          <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        </SegmentedControl.Root>
        <FieldError />
      </FieldRoot>
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={cell}>
      <FieldRoot invalid>
        <FieldLabel>View</FieldLabel>
        <SegmentedControl.Root name="view">
          <SegmentedControl.Item value="list">List</SegmentedControl.Item>
          <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        </SegmentedControl.Root>
        <FieldError>Pick a view</FieldError>
      </FieldRoot>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <SegmentedControl.Root asChild aria-label="As child" defaultValue="a">
      <div>
        <SegmentedControl.Item value="a" asChild>
          <span>Alpha</span>
        </SegmentedControl.Item>
        <SegmentedControl.Item value="b">Beta</SegmentedControl.Item>
      </div>
    </SegmentedControl.Root>
  ),
};

/** Under a right-to-left direction the block starts at the right edge and the arrows follow the reading order. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={column}>
      <SegmentedControl.Root name="rtl" aria-label="العرض" defaultValue="grid">
        <SegmentedControl.Item value="list">قائمة</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">شبكة</SegmentedControl.Item>
        <SegmentedControl.Item value="board">لوحة</SegmentedControl.Item>
      </SegmentedControl.Root>
      <SegmentedControl.Root
        name="rtl-vertical"
        aria-label="عمودي"
        orientation="vertical"
        defaultValue="list"
        variant="outline"
      >
        <SegmentedControl.Item value="list">قائمة</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">شبكة</SegmentedControl.Item>
      </SegmentedControl.Root>
    </div>
  ),
};

const ThemeRow = ({
  theme,
  children,
}: {
  theme: 'light' | 'dark' | 'contrast';
  children: ReactNode;
}) => (
  <div
    className="panux-ui-theme"
    data-theme={theme}
    style={{ ...row, padding: 12, background: colorVars.bg.canvas, color: colorVars.fg.default }}
  >
    {children}
  </div>
);

/** Rendered inside each theme, each row with its own canvas and text colour. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <ThemeRow key={theme} theme={theme}>
          <Views label={`${theme} solid`} />
          <Views label={`${theme} outline`} variant="outline" />
          <Views label={`${theme} invalid`} invalid />
          <Views label={`${theme} disabled`} disabled />
          <Views label={`${theme} read only`} readOnly />
          <Views label={`${theme} vertical`} orientation="vertical" colorScheme="success" />
        </ThemeRow>
      ))}
    </div>
  ),
};
