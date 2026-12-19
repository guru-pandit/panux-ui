import { colorVars } from '@panux-ui/tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Prose } from '../Prose/Prose';
import { DataList } from './DataList';

const meta: Meta<typeof DataList.Root> = {
  title: 'PanuxUI/Data Display/Data List',
  component: DataList.Root,
  argTypes: {
    orientation: { control: 'radio', options: ['vertical', 'horizontal'] },
    variant: { control: 'radio', options: ['plain', 'divided'] },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    stackBelow: { control: 'radio', options: [undefined, 'sm', 'md'] },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof DataList.Root>;

const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 32 };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

const sample = (
  <>
    <DataList.Item>
      <DataList.Label>Name</DataList.Label>
      <DataList.Value>Ada Lovelace</DataList.Value>
    </DataList.Item>
    <DataList.Item>
      <DataList.Label>Role</DataList.Label>
      <DataList.Value>Analyst and mathematician</DataList.Value>
    </DataList.Item>
    <DataList.Item>
      <DataList.Label>Registration number</DataList.Label>
      <DataList.Value>1815-12-10</DataList.Value>
    </DataList.Item>
  </>
);

export const Default: Story = {
  render: (args) => <DataList.Root {...args}>{sample}</DataList.Root>,
};

/** Both orientations side by side: horizontal columns line up across every row. */
export const Orientations: Story = {
  render: () => (
    <div style={row}>
      {(['vertical', 'horizontal'] as const).map((orientation) => (
        <DataList.Root key={orientation} orientation={orientation} style={{ minInlineSize: 280 }}>
          {sample}
        </DataList.Root>
      ))}
    </div>
  ),
};

/** Both variants side by side. */
export const Variants: Story = {
  render: () => (
    <div style={row}>
      {(['plain', 'divided'] as const).map((variant) => (
        <DataList.Root
          key={variant}
          orientation="horizontal"
          variant={variant}
          style={{ minInlineSize: 280 }}
        >
          {sample}
        </DataList.Root>
      ))}
    </div>
  ),
};

/** All three sizes side by side. */
export const Sizes: Story = {
  render: () => (
    <div style={row}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <DataList.Root key={size} size={size} variant="divided" style={{ minInlineSize: 220 }}>
          {sample}
        </DataList.Root>
      ))}
    </div>
  ),
};

/** No stacking, stackBelow sm and stackBelow md in a 360 px column: only the opted-in lists stack. */
export const StackBelow: Story = {
  render: () => (
    <div style={{ ...column, inlineSize: 360 }}>
      {([undefined, 'sm', 'md'] as const).map((stackBelow) => (
        <DataList.Root key={String(stackBelow)} orientation="horizontal" stackBelow={stackBelow}>
          {sample}
        </DataList.Root>
      ))}
    </div>
  ),
};

/** Several values for one label, and rich content in a value. */
export const RichValues: Story = {
  render: () => (
    <DataList.Root orientation="horizontal" variant="divided">
      <DataList.Item>
        <DataList.Label>Email</DataList.Label>
        <DataList.Value>ada@example.test</DataList.Value>
        <DataList.Value>lovelace@example.test</DataList.Value>
      </DataList.Item>
      <DataList.Item>
        <DataList.Label>Profile</DataList.Label>
        <DataList.Value>
          <a href="#profile">Open the profile</a>
        </DataList.Value>
      </DataList.Item>
    </DataList.Root>
  ),
};

/** Every part renders onto its child. */
export const AsChild: Story = {
  render: () => (
    <DataList.Root asChild orientation="horizontal">
      <section aria-label="Details">
        <DataList.Item asChild>
          <article>
            <DataList.Label asChild>
              <h4>Term</h4>
            </DataList.Label>
            <DataList.Value asChild>
              <p>Details</p>
            </DataList.Value>
          </article>
        </DataList.Item>
      </section>
    </DataList.Root>
  ),
};

/** Every row sets its own canvas and text colour, so the list is judged on its own theme. */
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
            padding: 16,
            background: colorVars.bg.canvas,
            color: colorVars.fg.default,
          }}
        >
          <DataList.Root orientation="horizontal" variant="divided">
            {sample}
          </DataList.Root>
        </div>
      ))}
    </div>
  ),
};

/** Right to left: the label column sits on the inline-start side. */
export const Rtl: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <DataList.Root orientation="horizontal" variant="divided">
        <DataList.Item>
          <DataList.Label>الاسم</DataList.Label>
          <DataList.Value>أدا لوفلايس</DataList.Value>
        </DataList.Item>
        <DataList.Item>
          <DataList.Label>الدور</DataList.Label>
          <DataList.Value>محللة</DataList.Value>
        </DataList.Item>
      </DataList.Root>
    </div>
  ),
};

/** Inside Prose a bare dl and the component sit side by side, and Value children get no Prose margin. */
export const InsideProse: Story = {
  render: () => (
    <Prose>
      <dl>
        <dt>Bare term</dt>
        <dd>Bare details, styled by Prose</dd>
      </dl>
      <DataList.Root orientation="horizontal">
        <DataList.Item>
          <DataList.Label>Component</DataList.Label>
          <DataList.Value>
            <span>First child</span>
            <span>Second child, no Prose margin</span>
          </DataList.Value>
        </DataList.Item>
      </DataList.Root>
    </Prose>
  ),
};
