import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { colorVars } from '@panux-ui/tokens';
import { Field } from '../Field/Field';
import { Switch } from './Switch';

const meta: Meta<typeof Switch.Root> = {
  title: 'PanuxUI/Forms/Switch',
  component: Switch.Root,
  argTypes: {
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    radius: { control: 'select', options: ['none', 'sm', 'md', 'lg', 'full'] },
    colorScheme: {
      control: 'select',
      options: ['accent', 'neutral', 'danger', 'success', 'warning'],
    },
    state: { control: 'select', options: [undefined, 'idle', 'pending', 'success', 'error'] },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    required: { control: 'boolean' },
    invalid: { control: 'boolean' },
    asChild: { control: 'boolean' },
  },
};

export default meta;

type Story = StoryObj<typeof Switch.Root>;
type RootProps = Parameters<typeof Switch.Root>[0];

const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;
const schemes = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const states = [
  'off',
  'on',
  'invalid',
  'disabled',
  'disabled on',
  'readOnly',
  'pending',
  'pending on',
  'success',
  'success off',
  'error',
] as const;

const row: CSSProperties = { display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' };
const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

function stateProps(state: (typeof states)[number]): Partial<RootProps> {
  switch (state) {
    case 'on':
      return { defaultChecked: true };
    case 'invalid':
      return { invalid: true };
    case 'disabled':
      return { disabled: true };
    case 'disabled on':
      return { disabled: true, defaultChecked: true };
    case 'readOnly':
      return { readOnly: true, defaultChecked: true };
    case 'pending':
      return { state: 'pending' };
    case 'pending on':
      return { state: 'pending', defaultChecked: true };
    case 'success':
      return { state: 'success', defaultChecked: true };
    case 'success off':
      return { state: 'success' };
    case 'error':
      return { state: 'error' };
    default:
      return {};
  }
}

function Toggle({ label, ...props }: RootProps & { label?: string }) {
  return (
    <Switch.Root {...props}>
      <Switch.Input aria-label={label ? undefined : 'Switch'} />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      {label ? <Switch.Label>{label}</Switch.Label> : null}
    </Switch.Root>
  );
}

export const Default: Story = {
  render: (args) => <Toggle {...args} label="Email alerts" />,
};

/** The Chromatic-relevant gallery: 3 sizes x 11 states, including the pending, success and error lifecycle. */
export const SizeStateGallery: Story = {
  render: () => (
    <div style={column}>
      {sizes.map((size) => (
        <div key={size} style={row}>
          {states.map((state) => (
            <Toggle key={state} size={size} label={state} {...stateProps(state)} />
          ))}
        </div>
      ))}
    </div>
  ),
};

/** The colorScheme axis: 5 schemes, off, on and pending. Tab or hover a switch to see its ring and hover edge. */
export const Colors: Story = {
  render: () => (
    <div style={column}>
      {schemes.map((colorScheme) => (
        <div key={colorScheme} style={row}>
          <Toggle colorScheme={colorScheme} label={`${colorScheme} off`} />
          <Toggle colorScheme={colorScheme} defaultChecked label={`${colorScheme} on`} />
          <Toggle colorScheme={colorScheme} state="pending" defaultChecked label="pending" />
          <Toggle colorScheme={colorScheme} state="success" defaultChecked label="success" />
        </div>
      ))}
    </div>
  ),
};

/** The radius axis. The default (md) is a rounded rectangle with a square-ish thumb; full is the pill. */
export const Radii: Story = {
  render: () => (
    <div style={row}>
      {radii.map((radius) => (
        <Toggle key={radius} radius={radius} defaultChecked label={radius} />
      ))}
    </div>
  ),
};

/** Without a visible label the hit area is still the minimum target size. */
export const NoLabel: Story = {
  render: () => (
    <div style={row}>
      {sizes.map((size) => (
        <Switch.Root key={size} size={size}>
          <Switch.Input aria-label={`Dark mode ${size}`} />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Root>
      ))}
    </div>
  ),
};

function delay(ms: number, fail: boolean): Promise<void> {
  return new Promise((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error('x')) : resolve()), ms),
  );
}

/** Click: the switch flips at once, dims while saving, shows a check on success and returns to idle after two seconds. */
export const SavesASetting: Story = {
  render: () => (
    <Switch.Root
      onAction={() => delay(1200, false)}
      pendingLabel="Saving"
      successLabel="Saved"
      errorLabel="Could not save"
    >
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>Email alerts</Switch.Label>
    </Switch.Root>
  ),
};

/** The action always fails: the switch flips back and shows the thicker danger edge for two seconds. */
export const ActionFails: Story = {
  render: () => (
    <Switch.Root
      onAction={() => delay(900, true)}
      pendingLabel="Saving"
      errorLabel="Could not save"
    >
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>Email alerts (fails)</Switch.Label>
    </Switch.Root>
  ),
};

function Controlled() {
  const [on, setOn] = useState(true);
  return (
    <div style={column}>
      <Toggle checked={on} onCheckedChange={setOn} label="Controlled" />
      <span>{on ? 'On' : 'Off'}</span>
    </div>
  );
}

export const ControlledSwitch: Story = {
  args: {
    radius: 'full',
  },

  render: () => <Controlled />,
};

/** A link inside the label takes its own click and does not flip the switch. */
export const LabelWithLink: Story = {
  render: () => (
    <Switch.Root>
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>
        Share with the <a href="#team">team</a>
      </Switch.Label>
    </Switch.Root>
  ),
};

export const InField: Story = {
  render: () => (
    <div style={column}>
      <Field.Root>
        <Toggle label="Email me weekly" />
        <Field.Description>You can change this later.</Field.Description>
      </Field.Root>
      <Field.Root invalid>
        <Toggle label="Accept the terms" required />
        <Field.Error>You must accept to continue.</Field.Error>
      </Field.Root>
    </div>
  ),
};

export const AsChild: Story = {
  render: () => (
    <Switch.Root asChild>
      <div style={{ display: 'inline-flex' }}>
        <Switch.Input aria-label="As child" />
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Switch.Label>A div as the root</Switch.Label>
      </div>
    </Switch.Root>
  ),
};

/** Right-to-left: the thumb travels along the inline axis, so it rests at the right edge when off and travels left. */
export const Rtl: Story = {
  render: () => (
    <div dir="rtl" style={row}>
      <Toggle label="Off" />
      <Toggle label="On" defaultChecked />
    </div>
  ),
};

/** Dark and contrast themes side by side. */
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
          {states.map((state) => (
            <Toggle key={state} label={state} {...stateProps(state)} />
          ))}
        </div>
      ))}
    </div>
  ),
};
