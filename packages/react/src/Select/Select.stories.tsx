import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { Select } from './Select';

const meta: Meta<typeof Select.Trigger> = {
  title: 'PanuxUI/Forms/Select',
  component: Select.Trigger,
  argTypes: {
    variant: { control: 'radio', options: ['outline', 'subtle'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Select.Trigger>;

const variants = ['outline', 'subtle'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = ['default', 'placeholder', 'invalid', 'disabled', 'read only', 'required'] as const;
const sides = ['bottom', 'top'] as const;
const aligns = ['start', 'center', 'end'] as const;

const row: CSSProperties = { display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const cell: CSSProperties = { inlineSize: 200 };

const FRUITS = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry', disabled: true },
  { value: 'date', label: 'Date' },
  { value: 'elderberry', label: 'Elderberry' },
];

type FruitsProps = Omit<ComponentProps<typeof Select.Root>, 'children'> & {
  look?: Omit<ComponentProps<typeof Select.Trigger>, 'children'>;
  content?: ComponentProps<typeof Select.Content>;
  label?: string | null;
  items?: typeof FRUITS;
  children?: ReactNode;
};

/** One complete select over the fruit list (a disabled row among them), named by `label` unless a Field names it. */
function Fruits({ look, content, label = 'Fruit', items = FRUITS, children, ...root }: FruitsProps) {
  return (
    <Select.Root {...root}>
      <Select.Trigger {...(label === null ? {} : { 'aria-label': label })} {...look}>
        <Select.Value placeholder="Pick a fruit" />
        <Select.Icon />
      </Select.Trigger>
      <Select.Content {...content}>
        <Select.Viewport>
          {children ??
            items.map((fruit) => (
              <Select.Item key={fruit.value} value={fruit.value} disabled={fruit.disabled}>
                <Select.ItemText>{fruit.label}</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Root>
  );
}

const manyItems = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ value: `item-${i + 1}`, label: `Option ${i + 1}` }));

const stateProps = (state: (typeof states)[number]): Partial<FruitsProps> => {
  switch (state) {
    case 'placeholder':
      return {};
    case 'invalid':
      return { invalid: true, defaultValue: 'banana' };
    case 'disabled':
      return { disabled: true, defaultValue: 'banana' };
    case 'read only':
      return { readOnly: true, defaultValue: 'banana' };
    case 'required':
      return { required: true };
    default:
      return { defaultValue: 'banana' };
  }
};

export const Default: Story = {
  render: (args) => (
    <div style={cell}>
      <Fruits look={args} defaultValue="banana" />
    </div>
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
              <div key={state} style={cell}>
                <Fruits label={`${variant} ${size} ${state}`} look={{ variant, size }} {...stateProps(state)} />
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
          <Fruits label={`radius ${radius}`} look={{ radius }} defaultValue="apple" />
        </div>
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
            <div key={colorScheme} style={cell}>
              <Fruits label={`${variant} ${colorScheme}`} look={{ variant, colorScheme }} defaultValue="apple" />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};

const ThemeRow = ({ theme, children }: { theme: 'light' | 'dark' | 'contrast'; children: ReactNode }) => (
  <div
    className="panux-ui-theme"
    data-theme={theme}
    style={{
      ...row,
      padding: 12,
      minBlockSize: 280,
      background: colorVars.bg.canvas,
      color: colorVars.fg.default,
    }}
  >
    {children}
  </div>
);

/** Rendered inside each theme, each row with its own canvas and text colour; one list is open in each, and the list takes the theme of its row. */
export const Themes: Story = {
  render: () => (
    <div style={column}>
      {(['light', 'dark', 'contrast'] as const).map((theme) => (
        <ThemeRow key={theme} theme={theme}>
          <div style={cell}>
            <Fruits label={`${theme} open`} defaultValue="banana" defaultOpen />
          </div>
          <div style={cell}>
            <Fruits label={`${theme} subtle`} look={{ variant: 'subtle', colorScheme: 'success' }} defaultValue="apple" />
          </div>
          <div style={cell}>
            <Fruits label={`${theme} invalid`} invalid defaultValue="apple" />
          </div>
          <div style={cell}>
            <Fruits label={`${theme} disabled`} disabled defaultValue="apple" />
          </div>
          <div style={cell}>
            <Fruits label={`${theme} read only`} readOnly defaultValue="apple" />
          </div>
        </ThemeRow>
      ))}
    </div>
  ),
};

/** Groups with labels, a separator, and a disabled item and a disabled group; the list is open. */
export const GroupsAndSeparators: Story = {
  render: () => (
    <div style={{ ...cell, minBlockSize: 380 }}>
      <Fruits label="Food" defaultValue="apple" defaultOpen>
        <Select.Group>
          <Select.Label>Fruit</Select.Label>
          <Select.Item value="apple">
            <Select.ItemText>Apple</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
          <Select.Item value="cherry" disabled>
            <Select.ItemText>Cherry (out of season)</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
        </Select.Group>
        <Select.Separator />
        <Select.Group>
          <Select.Label>Vegetables</Select.Label>
          <Select.Item value="carrot">
            <Select.ItemText>Carrot</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
        </Select.Group>
        <Select.Separator />
        <Select.Group disabled>
          <Select.Label>Sold out</Select.Label>
          <Select.Item value="kale">
            <Select.ItemText>Kale</Select.ItemText>
          </Select.Item>
          <Select.Item value="leek">
            <Select.ItemText>Leek</Select.ItemText>
          </Select.Item>
        </Select.Group>
      </Fruits>
    </div>
  ),
};

/** Three list heights with many options: 8rem, 14rem and the default (eight and a half rows). The list scrolls inside its viewport. */
export const MaxHeights: Story = {
  render: () => (
    <div style={{ ...row, gap: 32, minBlockSize: 420 }}>
      {[
        { label: 'max height 8rem', maxHeight: '8rem' },
        { label: 'max height 14rem', maxHeight: '14rem' },
        { label: 'default max height', maxHeight: undefined },
      ].map(({ label, maxHeight }) => (
        <div key={label} style={cell}>
          <Fruits label={label} items={manyItems(60)} defaultValue="item-3" defaultOpen content={{ maxHeight }} />
        </div>
      ))}
    </div>
  ),
};

/** Long labels truncate with an ellipsis in the trigger and in the rows. */
export const LongText: Story = {
  render: () => (
    <div style={{ ...cell, minBlockSize: 220 }}>
      <Fruits
        label="Long text"
        defaultValue="long"
        defaultOpen
        items={[
          { value: 'long', label: 'A very long option label that cannot fit in the trigger at this width' },
          { value: 'short', label: 'Short' },
        ]}
        content={{ matchTriggerWidth: true }}
      />
    </div>
  ),
};

/** The list is at least the trigger's width and may grow (left), or is exactly the trigger's width (right). */
export const MatchTriggerWidth: Story = {
  render: () => (
    <div style={{ ...row, gap: 220, minBlockSize: 260 }}>
      {[false, true].map((matchTriggerWidth) => (
        <div key={String(matchTriggerWidth)} style={{ inlineSize: 120 }}>
          <Fruits
            label={matchTriggerWidth ? 'exact width' : 'minimum width'}
            defaultOpen
            defaultValue="banana"
            content={{ matchTriggerWidth }}
            items={[
              { value: 'banana', label: 'Banana' },
              { value: 'dragon', label: 'Dragon fruit, the pink one' },
            ]}
          />
        </div>
      ))}
    </div>
  ),
};

/** Side and align: every combination is open, the list sits the sideOffset (default 4px) from the trigger. */
export const SideAndAlign: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 280px)', gap: 8 }}>
      {sides.flatMap((side) =>
        aligns.map((align) => (
          <div
            key={`${side}-${align}`}
            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', blockSize: 260 }}
          >
            <div style={{ inlineSize: 120 }}>
              <Fruits
                label={`${side} ${align}`}
                defaultOpen
                items={[
                  { value: 'apple', label: 'Apple' },
                  { value: 'dragon', label: 'Dragon fruit, the pink one' },
                  { value: 'banana', label: 'Banana' },
                ]}
                content={{ side, align }}
                defaultValue="apple"
              />
            </div>
          </div>
        )),
      )}
    </div>
  ),
};

/** Open by default, for visual regression: the first row is highlighted with its tint and ring, the selected row carries the check. */
export const OpenByDefault: Story = {
  render: () => (
    <div style={{ ...row, gap: 32, minBlockSize: 280 }}>
      <div style={cell}>
        <Fruits label="Open" defaultOpen />
      </div>
      <div style={cell}>
        <Fruits label="Open with a value" defaultOpen defaultValue="date" />
      </div>
      <div style={cell}>
        <Fruits label="Open large danger" defaultOpen defaultValue="apple" look={{ size: 'lg', colorScheme: 'danger', radius: 'lg' }} />
      </div>
      <div style={cell}>
        <Fruits label="Open small subtle" defaultOpen defaultValue="apple" look={{ size: 'sm', variant: 'subtle', colorScheme: 'warning', radius: 'none' }} />
      </div>
    </div>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [value, setValue] = useState('banana');
    return (
      <div style={{ ...cell, ...column }}>
        <Fruits label="Controlled" value={value} onValueChange={setValue} />
        <output>Selected: {value}</output>
      </div>
    );
  },
};

/** One label per Field, whichever the placement: the trigger is named by it, and a placeholder never stands in for a name. */
export const InField: Story = {
  render: () => (
    <div style={{ ...column, inlineSize: 520 }}>
      {(['stacked', 'inline', 'floating'] as const).map((labelPlacement) => (
        <FieldRoot key={labelPlacement} labelPlacement={labelPlacement} required>
          <FieldLabel>Favourite fruit</FieldLabel>
          <Fruits label={null} name={`fruit-${labelPlacement}`} />
          <FieldDescription>Pick one from the list.</FieldDescription>
          <FieldError />
        </FieldRoot>
      ))}
      <FieldRoot labelPlacement="floating">
        <FieldLabel>With a value</FieldLabel>
        <Fruits label={null} defaultValue="banana" />
      </FieldRoot>
    </div>
  ),
};

/** Inline placement without a description: the label shares a baseline with the text of the trigger. */
export const InFieldInline: Story = {
  render: () => (
    <div style={{ ...column, inlineSize: 520 }}>
      {sizes.map((size) => (
        <FieldRoot key={size} labelPlacement="inline">
          <FieldLabel>Fruit {size}</FieldLabel>
          <Fruits label={null} look={{ size }} defaultValue="banana" />
        </FieldRoot>
      ))}
    </div>
  ),
};

export const InFieldOpen: Story = {
  render: () => (
    <div style={{ inlineSize: 320, minBlockSize: 320 }}>
      <FieldRoot labelPlacement="floating">
        <FieldLabel>Favourite fruit</FieldLabel>
        <Fruits label={null} defaultOpen defaultValue="apricot" />
      </FieldRoot>
    </div>
  ),
};

export const InvalidWithError: Story = {
  render: () => (
    <div style={{ ...cell, inlineSize: 320 }}>
      <FieldRoot invalid>
        <FieldLabel>Favourite fruit</FieldLabel>
        <Fruits label={null} />
        <FieldError>Pick a fruit</FieldError>
      </FieldRoot>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <div style={cell}>
      <Select.Root defaultValue="a">
        <Select.Trigger asChild>
          <button aria-label="As child" style={{ cursor: 'pointer' }}>
            <Select.Value />
          </button>
        </Select.Trigger>
        <Select.Content>
          <Select.Viewport>
            <Select.Item value="a">
              <Select.ItemText>Alpha</Select.ItemText>
            </Select.Item>
            <Select.Item value="b" asChild>
              <div>
                <Select.ItemText>Beta</Select.ItemText>
              </div>
            </Select.Item>
          </Select.Viewport>
        </Select.Content>
      </Select.Root>
    </div>
  ),
};

/** Under a right-to-left direction the chevron is at the left, the text aligns right, and the list opens from the trigger's start edge. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" lang="ar" style={{ ...row, gap: 32, minBlockSize: 280 }}>
      <div style={cell}>
        <Fruits label="الفاكهة" defaultValue="banana" defaultOpen items={[
          { value: 'apple', label: 'تفاح' },
          { value: 'banana', label: 'موز' },
          { value: 'cherry', label: 'كرز', disabled: true },
          { value: 'date', label: 'تمر' },
        ]} />
      </div>
      <div style={cell}>
        <Fruits label="الفاكهة مغلقة" defaultValue="banana" items={[{ value: 'banana', label: 'موز' }]} />
      </div>
    </div>
  ),
};
