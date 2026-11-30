import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Textarea } from '../Textarea/Textarea';
import { Fieldset } from './Fieldset';

const meta: Meta<typeof Fieldset.Root> = {
  title: 'PanuxUI/Forms/Fieldset',
  component: Fieldset.Root,
  argTypes: {
    disabled: { control: 'boolean' },
    invalid: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Fieldset.Root>;

const grid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(220px, 1fr))',
  gap: 32,
  alignItems: 'start',
};

function Fields() {
  return (
    <>
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input placeholder="Ada Lovelace" />
      </Field.Root>
      <Field.Root>
        <Field.Label>Bio</Field.Label>
        <Textarea placeholder="A line about you" rows={3} />
      </Field.Root>
    </>
  );
}

export const Default: Story = {
  render: (args) => (
    <div style={{ inlineSize: 360 }}>
      <Fieldset.Root {...args}>
        <Fieldset.Legend>Profile</Fieldset.Legend>
        <Fieldset.Description>Shown on your public page.</Fieldset.Description>
        <Fields />
        <Fieldset.Error>Fill in at least one field.</Fieldset.Error>
      </Fieldset.Root>
    </div>
  ),
};

/** The Chromatic-relevant gallery: default, with a description, disabled, invalid with the group error. */
export const StateGallery: Story = {
  render: () => (
    <div style={grid}>
      <Fieldset.Root>
        <Fieldset.Legend>Legend only</Fieldset.Legend>
      </Fieldset.Root>
      <Fieldset.Root>
        <Fieldset.Legend>With a description</Fieldset.Legend>
        <Fieldset.Description>Shown on your public page.</Fieldset.Description>
        <Fields />
      </Fieldset.Root>
      <Fieldset.Root disabled>
        <Fieldset.Legend>Disabled</Fieldset.Legend>
        <Fieldset.Description>Locked while saving.</Fieldset.Description>
        <Fields />
      </Fieldset.Root>
      <Fieldset.Root invalid>
        <Fieldset.Legend>Invalid</Fieldset.Legend>
        <Fieldset.Description>At least one is required.</Fieldset.Description>
        <Fields />
        <Fieldset.Error>Fill in at least one field.</Fieldset.Error>
      </Fieldset.Root>
      <Fieldset.Root disabled invalid>
        <Fieldset.Legend>Disabled and invalid</Fieldset.Legend>
        <Fields />
        <Fieldset.Error>Fill in at least one field.</Fieldset.Error>
      </Fieldset.Root>
    </div>
  ),
};

/** A Field in each label placement inside one Fieldset; inline stacks below 28rem of Field width. */
export const WithFieldPlacements: Story = {
  render: () => (
    <div style={{ inlineSize: 560 }}>
      <Fieldset.Root>
        <Fieldset.Legend>Placements</Fieldset.Legend>
        {(['stacked', 'floating', 'inline', 'inside'] as const).map((labelPlacement) => (
          <Field.Root key={labelPlacement} labelPlacement={labelPlacement}>
            <Field.Label>Name ({labelPlacement})</Field.Label>
            <Input placeholder="Ada" />
          </Field.Root>
        ))}
      </Fieldset.Root>
    </div>
  ),
};

export const Nested: Story = {
  render: () => (
    <div style={{ inlineSize: 360 }}>
      <Fieldset.Root>
        <Fieldset.Legend>Account</Fieldset.Legend>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input type="email" placeholder="you@example.com" />
        </Field.Root>
        <Fieldset.Root disabled>
          <Fieldset.Legend>Address (disabled, so everything inside is)</Fieldset.Legend>
          <Fieldset.Root>
            <Fieldset.Legend>Billing</Fieldset.Legend>
            <Fields />
          </Fieldset.Root>
        </Fieldset.Root>
      </Fieldset.Root>
    </div>
  ),
};

/** A control inside the real legend is exempt from the group's disabled state, as in HTML. */
export const ControlInTheLegend: Story = {
  render: () => (
    <div style={{ inlineSize: 360 }}>
      <Fieldset.Root disabled>
        <Fieldset.Legend>
          <Input aria-label="Group name" placeholder="Group name" />
        </Fieldset.Legend>
        <Fields />
      </Fieldset.Root>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <div style={{ inlineSize: 360 }}>
      <Fieldset.Root asChild>
        <section role="group">
          <Fieldset.Legend asChild>
            <h3>Profile</h3>
          </Fieldset.Legend>
          <Fields />
        </section>
      </Fieldset.Root>
    </div>
  ),
};

export const RTL: Story = {
  render: () => (
    <div dir="rtl" style={{ inlineSize: 360 }}>
      <Fieldset.Root invalid>
        <Fieldset.Legend>الملف الشخصي</Fieldset.Legend>
        <Fields />
        <Fieldset.Error>املأ حقلا واحدا على الأقل.</Fieldset.Error>
      </Fieldset.Root>
    </div>
  ),
};
