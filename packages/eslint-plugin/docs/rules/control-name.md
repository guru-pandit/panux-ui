# panux/control-name

Reports an `Input`, `Textarea`, `NativeSelect`, `NumberInput.Root`, a single-thumb `Slider.Root`, `Select.Root`, `SegmentedControl.Root`, `Checkbox.Group` or `Radio.Group` from `@panux-ui/react` inside a `Field.Root` that provably gives it no accessible name, and a `Checkbox`, `Radio` item or `Switch` that provably has none.

A control with no accessible name is invisible to a screen reader user, and a placeholder is not a name. Inside a Field the name normally comes from the `Field.Label`; this rule catches the Field that has none, or only an empty one. A toggle is named by its own `Label` part, by a `Field.Label` when it is the single control of a Field, or by an `aria-label` or `aria-labelledby` on its `Input`. It is enabled as an error by `panux.configs.recommended`.

## What it reports

The rule reports only what it can prove from the one file being linted. It stays silent whenever the answer depends on code it cannot see (see [What it does not report](#what-it-does-not-report)).

### `fieldWithoutLabel`

The control's nearest enclosing `Field.Root` in the same file holds no `Field.Label` at all. The control is an `Input`, a `Textarea`, a `NativeSelect`, a `NumberInput.Root` (its `NumberInput.Input` is the control the label follows), a single-thumb `Slider.Root` (its one `Slider.Thumb`), a `Select.Root` (its `Select.Trigger`; the Root renders no element, so only the Trigger can carry an `aria-label`, an `aria-labelledby` or an `id`), a `SegmentedControl.Root`, a `Checkbox.Group` or a `Radio.Group`: a Field names a group with `aria-labelledby` pointing at its label.

Incorrect:

```tsx
import { Field, Input } from '@panux-ui/react';

<Field.Root>
  <Input placeholder="Email" />
</Field.Root>;

<Field.Root>
  <Field.Description>We never share it.</Field.Description>
  <Input type="email" />
</Field.Root>;
```

Correct:

```tsx
import { Field, Input } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Email</Field.Label>
  <Input type="email" />
</Field.Root>;

// A name on the control itself is enough.
<Field.Root>
  <Input aria-label="Email" />
</Field.Root>;

// A native label wrapped around the control names it, as in HTML.
<Field.Root>
  <label>
    Email <Input type="email" />
  </label>
</Field.Root>;
```

A `NativeSelect`, a `NumberInput` and a single-thumb `Slider` are reported the same way:

Incorrect:

```tsx
import { Field, NativeSelect, NumberInput, Slider } from '@panux-ui/react';

<Field.Root>
  <NativeSelect placeholder="Pick a plan" />
</Field.Root>;

<Field.Root>
  <NumberInput.Root>
    <NumberInput.Input />
    <NumberInput.Decrement />
    <NumberInput.Increment />
  </NumberInput.Root>
</Field.Root>;

<Field.Root>
  <Slider.Root defaultValue={[40]}>
    <Slider.Track>
      <Slider.Range />
    </Slider.Track>
    <Slider.Thumb />
  </Slider.Root>
</Field.Root>;
```

Correct:

```tsx
import { Field, NativeSelect, NumberInput, Slider } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Plan</Field.Label>
  <NativeSelect placeholder="Pick a plan" />
</Field.Root>;

// A name on the control itself is enough.
<Field.Root>
  <NumberInput.Root>
    <NumberInput.Input aria-label="Quantity" />
  </NumberInput.Root>
</Field.Root>;

// A range Slider has a runtime thumb count, so it is not reported; each thumb needs its own name.
<Field.Root>
  <Slider.Root defaultValue={[20, 80]}>
    <Slider.Track>
      <Slider.Range />
    </Slider.Track>
    <Slider.Thumb aria-label="Minimum" />
    <Slider.Thumb aria-label="Maximum" />
  </Slider.Root>
</Field.Root>;
```

An unnamed group of toggles in a Field is reported the same way:

Incorrect:

```tsx
import { Field, Radio } from '@panux-ui/react';

<Field.Root>
  <Radio.Group>
    <Radio.Item value="a">
      <Radio.Input />
      <Radio.Label>Small</Radio.Label>
    </Radio.Item>
  </Radio.Group>
</Field.Root>;
```

Correct:

```tsx
import { Field, Radio } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Size</Field.Label>
  <Radio.Group>
    <Radio.Item value="a">
      <Radio.Input />
      <Radio.Label>Small</Radio.Label>
    </Radio.Item>
  </Radio.Group>
</Field.Root>;
```

A `Select` and a `SegmentedControl` are reported the same way:

Incorrect:

```tsx
import { Field, Select, SegmentedControl } from '@panux-ui/react';

<Field.Root>
  <Select.Root>
    <Select.Trigger>
      <Select.Value placeholder="Pick a fruit" />
    </Select.Trigger>
    <Select.Content>
      <Select.Viewport>
        <Select.Item value="apple">
          <Select.ItemText>Apple</Select.ItemText>
        </Select.Item>
      </Select.Viewport>
    </Select.Content>
  </Select.Root>
</Field.Root>;

<Field.Root>
  <SegmentedControl.Root>
    <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
    <SegmentedControl.Item value="list">List</SegmentedControl.Item>
  </SegmentedControl.Root>
</Field.Root>;
```

Correct:

```tsx
import { Field, Select, SegmentedControl } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Fruit</Field.Label>
  <Select.Root>
    <Select.Trigger>
      <Select.Value placeholder="Pick a fruit" />
    </Select.Trigger>
    <Select.Content>
      <Select.Viewport>
        <Select.Item value="apple">
          <Select.ItemText>Apple</Select.ItemText>
        </Select.Item>
      </Select.Viewport>
    </Select.Content>
  </Select.Root>
</Field.Root>;

<Field.Root>
  <Field.Label>View</Field.Label>
  <SegmentedControl.Root>
    <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
    <SegmentedControl.Item value="list">List</SegmentedControl.Item>
  </SegmentedControl.Root>
</Field.Root>;

// A name on the Select's Trigger is enough.
<Field.Root>
  <Select.Root>
    <Select.Trigger aria-label="Fruit" />
    <Select.Content>
      <Select.Viewport>
        <Select.Item value="apple">Apple</Select.Item>
      </Select.Viewport>
    </Select.Content>
  </Select.Root>
</Field.Root>;
```

### `emptyFieldLabel`

Every `Field.Label` the Root holds is provably empty: no children, only whitespace or blank expressions (`{''}`, `{null}`), or only `aria-hidden` elements (the required indicator is one).

Incorrect:

```tsx
import { Field, NativeSelect, Textarea } from '@panux-ui/react';

<Field.Root>
  <Field.Label />
  <Textarea />
</Field.Root>;

<Field.Root required>
  <Field.Label>
    <span aria-hidden="true">*</span>
  </Field.Label>
  <Textarea />
</Field.Root>;

// The same for a NativeSelect, a NumberInput and a single-thumb Slider.
<Field.Root>
  <Field.Label />
  <NativeSelect />
</Field.Root>;
```

Correct:

```tsx
import { Field, Textarea } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Notes</Field.Label>
  <Textarea />
</Field.Root>;

// The text may come from an expression the rule cannot read.
<Field.Root>
  <Field.Label>{label}</Field.Label>
  <Textarea />
</Field.Root>;
```

### `toggleWithoutName`

A `Checkbox.Root`, `Radio.Item` or `Switch.Root` whose content is fully visible in the file and that has no label of its own, no name on its `Input` and no Field label that names it. A `Field.Label` names only a single Checkbox or Switch that is the Field's control. It never names an item of a `Checkbox.Group` or `Radio.Group`: the Field names the group, so every item needs its own `Label` (or an `aria-label` on its `Input`). A name on the Root itself does not count, because the Root is a `span` and the input is what a screen reader announces.

Incorrect:

```tsx
import { Field, Radio, Switch } from '@panux-ui/react';

<Radio.Group aria-label="Size">
  <Radio.Item value="s">
    <Radio.Input />
    <Radio.Control />
  </Radio.Item>
</Radio.Group>;

<Field.Root>
  <Switch.Root>
    <Switch.Input />
    <Switch.Control />
  </Switch.Root>
</Field.Root>;
```

Correct:

```tsx
import { Field, Radio, Switch } from '@panux-ui/react';

<Radio.Group aria-label="Size">
  <Radio.Item value="s">
    <Radio.Input />
    <Radio.Control />
    <Radio.Label>Small</Radio.Label>
  </Radio.Item>
</Radio.Group>;

// The Field.Label names a single Switch that is the Field's control.
<Field.Root>
  <Field.Label>Wi-Fi</Field.Label>
  <Switch.Root>
    <Switch.Input />
    <Switch.Control />
  </Switch.Root>
</Field.Root>;

// A label-less toggle is named on its Input.
<Switch.Root>
  <Switch.Input aria-label="Wi-Fi" />
  <Switch.Control />
</Switch.Root>;
```

### `emptyToggleLabel`

The same, but every label that could name the toggle is provably empty: no children, only whitespace or blank expressions, or only `aria-hidden` elements such as the required indicator.

Incorrect:

```tsx
import { Checkbox } from '@panux-ui/react';

<Checkbox.Group aria-label="Toppings">
  <Checkbox.Root value="ham">
    <Checkbox.Input />
    <Checkbox.Label />
  </Checkbox.Root>
</Checkbox.Group>;
```

Correct:

```tsx
import { Checkbox } from '@panux-ui/react';

<Checkbox.Group aria-label="Toppings">
  <Checkbox.Root value="ham">
    <Checkbox.Input />
    <Checkbox.Label>Ham</Checkbox.Label>
  </Checkbox.Root>
</Checkbox.Group>;
```

## What it does not report

The policy is to report only provable misuse and to produce no false positives where the code cannot be judged. The rule is silent when:

- a `Select.Root` holds a component the rule does not know (it may render the Trigger), or its `Select.Trigger` has a spread, `asChild`, `id` or naming attribute, or is conditional; a `SegmentedControl.Root` has a spread, `asChild`, `id` or naming attribute,
- a `NumberInput.Root` or `Slider.Root` has a spread, `asChild`, `id` or naming attribute, its `NumberInput.Input` or `Slider.Thumb` has one, it holds a component the rule does not know, or a Slider is a range (a literal `value` or `defaultValue` array that is not one number, two or more thumbs, or thumbs from a `.map` or a condition: the thumb count is a runtime value),
- the control has a spread attribute (`{...props}`), an `asChild` that is not provably off, an `id` (a label elsewhere may point at it), or an `aria-label`, `aria-labelledby` or `title` that is not provably empty,
- an intrinsic `<label>` element encloses the control between it and the Root (a wrapping native label names the control by implicit association),
- anything inside the Root is a component the rule does not know, a child expression such as `{children}` or a call, or a spread child: it may render the label,
- the control is not provably inside the Root in this file (it is a prop value, or held in a variable or returned from a helper below the Root),
- the `Field.Label` is in a nested `Field.Root` (it belongs to that Root, so it is neither counted for the outer control nor missing for the inner one),
- the control is not inside a `Field.Root` in this file. A standalone `Input` is never provably unnamed: a caller's `Field.Root` may reach it through context. That case is covered at run time by the development warning `FieldControl:no-name`, which includes a control that has only a placeholder.
- a toggle is a single Checkbox or Switch outside any `Field.Root` and group (as for a standalone `Input`, a caller's `Field.Root` may name it, so it is not provably unnamed), sits inside a component the rule does not know, is wrapped by an intrinsic `<label>`, has an `asChild` Root (the child may be the label), holds a spread, a `children` attribute, a child expression or a component the rule does not know, or has an `Input` with a spread, an `asChild`, an `id` or an `aria-label`, `aria-labelledby` or `title` that is not provably empty,
- a toggle Root holds no `Input` at all (`panux/field-parts` reports that),
- the component is not imported from `@panux-ui/react` or one of its subpaths (a local `Input` is ignored; a type-only import is ignored).

## Import forms recognised

Named, aliased, namespace and subpath imports, for the compound and the flat part exports:

```tsx
import { Field, Input } from '@panux-ui/react';
import { Field as F } from '@panux-ui/react/field';
import { FieldRoot, FieldLabel } from '@panux-ui/react';
import * as P from '@panux-ui/react'; // P.Field.Root, P.FieldRoot, P.Input
```

If a report is wrong for your code, disable it on that line with a comment that says why.
