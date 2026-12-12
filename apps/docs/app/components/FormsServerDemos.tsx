// Live demos for input.mdx, field.mdx, textarea.mdx, fieldset.mdx, checkbox.mdx, radio.mdx,
// switch.mdx, native-select.mdx, number-input.mdx, slider.mdx, segmented-control.mdx and select.mdx that render in a SERVER module (no
// "use client"): the G5 proof, inside a real Next build, that `Input`, `Textarea`, `Fieldset`,
// `Checkbox`, `Radio`, `Switch`, `NativeSelect`, `NumberInput`, `Slider`, `SegmentedControl` and `Select` can be imported into a Server Component and rendered there, including with
// `asChild` (which attaches the shared Slot) and with native constraints only (required,
// readOnly, name, type, maxLength, rows). `next build` therefore proves the import graph and the
// prerender; the pin test `serverDemos.test.ts` fails if a directive, a hook or
// a handler is added here, so the proof cannot be silenced by turning this file
// into a client module. Only `Example` (the preview chrome) is a client
// component, and only serialisable props cross to it. The demo-source generator
// globs `app/components/*Demos.tsx`, so this file needs no extra registration
// (see scripts/generate-demo-source.mjs).

import { Checkbox } from '@panux-ui/react/checkbox';
import { Field } from '@panux-ui/react/field';
import { Fieldset } from '@panux-ui/react/fieldset';
import { Input } from '@panux-ui/react/input';
import { NativeSelect } from '@panux-ui/react/native-select';
import { NumberInput } from '@panux-ui/react/number-input';
import { Radio } from '@panux-ui/react/radio';
import { SegmentedControl } from '@panux-ui/react/segmented-control';
import { Select } from '@panux-ui/react/select';
import { Slider } from '@panux-ui/react/slider';
import { Stack } from '@panux-ui/react/stack';
import { Switch } from '@panux-ui/react/switch';
import { Textarea } from '@panux-ui/react/textarea';
import { Example } from './Example';

export function InputServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Input
          aria-label="Email"
          type="email"
          name="email"
          placeholder="you@example.com"
          required
        />
        <Input
          aria-label="Plan"
          variant="subtle"
          name="plan"
          defaultValue="Team"
          readOnly
          maxLength={20}
        />
        <Input asChild aria-label="Search">
          <input type="search" placeholder="Search the docs" />
        </Input>
      </Stack>
    </Example>
  );
}

export function FieldServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Field.Root required>
          <Field.Label>Email</Field.Label>
          <Input type="email" name="email" />
          <Field.Description>We only use it to send the receipt.</Field.Description>
        </Field.Root>
        <Field.Root labelPlacement="floating">
          <Field.Label>Plan</Field.Label>
          <Input name="plan" defaultValue="Team" maxLength={20} />
        </Field.Root>
      </Stack>
    </Example>
  );
}

export function TextareaServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Textarea
          aria-label="Message"
          name="message"
          placeholder="Write a message"
          rows={3}
          required
        />
        <Textarea
          aria-label="Notes"
          variant="subtle"
          name="notes"
          defaultValue="Read-only notes"
          readOnly
          maxLength={200}
        />
        <Textarea asChild aria-label="Comment">
          <textarea rows={2} placeholder="Comment" />
        </Textarea>
        <Field.Root labelPlacement="floating">
          <Field.Label>Bio</Field.Label>
          <Textarea name="bio" rows={3} defaultValue="Wrote the first program." />
        </Field.Root>
      </Stack>
    </Example>
  );
}

export function FieldsetServerRenderedExample() {
  return (
    <Example>
      <Fieldset.Root>
        <Fieldset.Legend>Profile</Fieldset.Legend>
        <Fieldset.Description>Shown on your public page.</Fieldset.Description>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input name="name" defaultValue="Ada Lovelace" />
        </Field.Root>
        <Field.Root>
          <Field.Label>Bio</Field.Label>
          <Textarea name="bio" rows={3} />
        </Field.Root>
      </Fieldset.Root>
    </Example>
  );
}

export function CheckboxServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Checkbox.Root name="terms" value="accepted" required>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>I accept the terms</Checkbox.Label>
        </Checkbox.Root>
        <Checkbox.Group aria-label="Toppings" name="toppings" defaultValue={['cheese']}>
          {['cheese', 'olives'].map((value) => (
            <Checkbox.Root key={value} value={value} variant="outline">
              <Checkbox.Input />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label>{value}</Checkbox.Label>
            </Checkbox.Root>
          ))}
        </Checkbox.Group>
        <Checkbox.Root asChild defaultChecked="indeterminate">
          <div>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Select all</Checkbox.Label>
          </div>
        </Checkbox.Root>
      </Stack>
    </Example>
  );
}

export function RadioServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Radio.Group aria-label="Plan" name="plan" defaultValue="team" required>
          {['free', 'team', 'enterprise'].map((plan) => (
            <Radio.Item key={plan} value={plan}>
              <Radio.Input />
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Label>{plan}</Radio.Label>
            </Radio.Item>
          ))}
        </Radio.Group>
        <Radio.Group asChild name="billing" defaultValue="monthly" orientation="horizontal">
          <div aria-label="Billing">
            {['monthly', 'yearly'].map((cycle) => (
              <Radio.Item key={cycle} value={cycle} variant="solid">
                <Radio.Input />
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Label>{cycle}</Radio.Label>
              </Radio.Item>
            ))}
          </div>
        </Radio.Group>
      </Stack>
    </Example>
  );
}

export function SwitchServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Switch.Root name="alerts" value="enabled" defaultChecked>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Email alerts</Switch.Label>
        </Switch.Root>
        <Switch.Root name="digest" size="sm" radius="full" colorScheme="neutral" required>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Digest</Switch.Label>
        </Switch.Root>
        <Switch.Root asChild disabled defaultChecked>
          <div>
            <Switch.Input />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Managed by your admin</Switch.Label>
          </div>
        </Switch.Root>
      </Stack>
    </Example>
  );
}

export function NativeSelectServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <NativeSelect
          aria-label="Country"
          name="country"
          placeholder="Choose a country"
          required
        >
          <option value="de">Germany</option>
          <option value="fr">France</option>
        </NativeSelect>
        <NativeSelect aria-label="Plan" name="plan" variant="subtle" defaultValue="team" readOnly>
          <option value="free">Free</option>
          <option value="team">Team</option>
        </NativeSelect>
        <NativeSelect asChild>
          <select aria-label="Region" name="region" defaultValue="eu" disabled>
            <option value="eu">Europe</option>
          </select>
        </NativeSelect>
      </Stack>
    </Example>
  );
}

export function NumberInputServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <NumberInput.Root name="quantity" min={0} max={10} defaultValue={2}>
          <NumberInput.Input aria-label="Quantity" />
          <NumberInput.Decrement />
          <NumberInput.Increment />
        </NumberInput.Root>
        <NumberInput.Root
          name="discount"
          min={0}
          max={1}
          step={0.05}
          defaultValue={0.1}
          formatOptions={{ style: 'percent' }}
        >
          <NumberInput.Input aria-label="Discount" variant="subtle" />
          <NumberInput.Decrement />
          <NumberInput.Increment />
        </NumberInput.Root>
        <NumberInput.Root asChild disabled defaultValue={5}>
          <div>
            <NumberInput.Input aria-label="Seats" />
            <NumberInput.Decrement />
            <NumberInput.Increment />
          </div>
        </NumberInput.Root>
      </Stack>
    </Example>
  );
}

export function SliderServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md" align="stretch" style={{ inlineSize: '100%', maxInlineSize: '22rem' }}>
        <Slider.Root name="volume" defaultValue={[40]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label="Volume" />
        </Slider.Root>
        <Slider.Root name="price" defaultValue={[20, 70]} aria-label="Price range">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label="Minimum price" />
          <Slider.Thumb aria-label="Maximum price" />
        </Slider.Root>
        <Slider.Root asChild disabled defaultValue={[30]}>
          <div>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb aria-label="Bass" />
          </div>
        </Slider.Root>
      </Stack>
    </Example>
  );
}

export function SegmentedControlServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <SegmentedControl.Root name="view" defaultValue="list" aria-label="View">
          <SegmentedControl.Item value="list">List</SegmentedControl.Item>
          <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        </SegmentedControl.Root>
        <SegmentedControl.Root
          name="period"
          variant="outline"
          defaultValue="week"
          readOnly
          aria-label="Period"
        >
          <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
          <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
        </SegmentedControl.Root>
        <SegmentedControl.Root asChild disabled defaultValue="b" aria-label="Alignment">
          <div>
            <SegmentedControl.Item value="a">Start</SegmentedControl.Item>
            <SegmentedControl.Item value="b">End</SegmentedControl.Item>
          </div>
        </SegmentedControl.Root>
      </Stack>
    </Example>
  );
}

export function SelectServerRenderedExample() {
  return (
    <Example>
      <Stack gap="md">
        <Select.Root name="fruit" defaultValue="banana" required>
          <Select.Trigger aria-label="Fruit">
            <Select.Value>Banana</Select.Value>
            <Select.Icon />
          </Select.Trigger>
          <Select.Content>
            <Select.Viewport aria-label="Fruit">
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
              <Select.Item value="banana">
                <Select.ItemText>Banana</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
        <Select.Root name="plan" defaultValue="team" readOnly>
          <Select.Trigger aria-label="Plan" variant="subtle">
            <Select.Value>Team</Select.Value>
            <Select.Icon />
          </Select.Trigger>
          <Select.Content>
            <Select.Viewport aria-label="Plan">
              <Select.Item value="free">
                <Select.ItemText>Free</Select.ItemText>
              </Select.Item>
              <Select.Item value="team">
                <Select.ItemText>Team</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
        <Select.Root disabled>
          <Select.Trigger asChild>
            <button type="button" aria-label="Region">
              <Select.Value placeholder="Choose a region" />
              <Select.Icon />
            </button>
          </Select.Trigger>
          <Select.Content>
            <Select.Viewport aria-label="Region">
              <Select.Item value="eu">
                <Select.ItemText>Europe</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
      </Stack>
    </Example>
  );
}
