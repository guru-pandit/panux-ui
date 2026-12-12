# panux/field-parts

Reports provable misuse of the `Field`, `Fieldset`, `Checkbox`, `Radio`, `Switch`, `NativeSelect`, `NumberInput`, `Slider`, `Select` and `SegmentedControl` parts from `@panux-ui/react`.

It is enabled as an error by `panux.configs.recommended`.

## What it reports

The rule reports only what it can prove from the one file being linted. It stays silent whenever the answer depends on code it cannot see (see [What it does not report](#what-it-does-not-report)).

### `multipleControls`

A `Field.Root` names and describes one control: its label, description and error are tied to a single control. Two or more controls (`Input`, `Textarea`, `NativeSelect`, a `NumberInput.Root`, a `Slider.Root`, a single `Checkbox.Root` or `Switch.Root`, a `Checkbox.Group`, a `Radio.Group`) that are certainly all rendered make the second one unreachable by the Field. The rule reports every control after the first. A group is one control however many items it holds, and so is a NumberInput with its steppers or a range Slider with its two thumbs.

Incorrect:

```tsx
import { Field, Input, NativeSelect, Slider } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Name</Field.Label>
  <Input />
  <Input />
</Field.Root>;

// A select and a slider cannot share one Field either.
<Field.Root>
  <Field.Label>Plan</Field.Label>
  <NativeSelect />
  <Slider.Root>
    <Slider.Thumb />
  </Slider.Root>
</Field.Root>;
```

Correct:

```tsx
import { Field, Fieldset, Input, Textarea } from '@panux-ui/react';

<Fieldset.Root>
  <Fieldset.Legend>Name</Fieldset.Legend>
  <Field.Root>
    <Field.Label>First</Field.Label>
    <Input />
  </Field.Root>
  <Field.Root>
    <Field.Label>Last</Field.Label>
    <Input />
  </Field.Root>
</Fieldset.Root>;

// Alternatives are not two controls.
<Field.Root>
  <Field.Label>Notes</Field.Label>
  {multiline ? <Textarea /> : <Input />}
</Field.Root>;
```

### `asChildTagMismatch`

With `asChild` a part renders onto its single child and keeps the child's element. `Field.Label`, `Fieldset.Root`, `Fieldset.Legend`, `Slider.Thumb` (it holds a hidden range input) and the toggle Roots, groups and labels (`Checkbox.Root`, `Checkbox.Group`, `Checkbox.Label`, `Radio.Group`, `Radio.Item`, `Radio.Label`, `Switch.Root`, `Switch.Label`) hold content (the label's text, the group's fields, the native input), so the child must be an element that can hold it. The rule reports a child that is an HTML void element (`input`, `img`, `br`, `hr` and the other elements that cannot have children), which would drop that content.

Any other element is supported by design and is not reported: a `Field.Label` rendered onto a `span` is tied to the control with `aria-labelledby` instead of `for`, a `Fieldset.Root` onto a `div` with `role="group"`, and a `Fieldset.Legend` onto a heading. Prefer the native element (`label`, `fieldset`, `legend`) when you can: it keeps click-to-focus on the label and the browser's own group semantics.

Incorrect:

```tsx
import { Fieldset } from '@panux-ui/react';

<Fieldset.Legend asChild>
  <input />
</Fieldset.Legend>;
```

A `Slider.Thumb` holds the hidden range input, so it is reported the same way:

Incorrect:

```tsx
import { Slider } from '@panux-ui/react';

<Slider.Root>
  <Slider.Thumb asChild>
    <img alt="" src="/thumb.svg" />
  </Slider.Thumb>
</Slider.Root>;
```

Correct:

```tsx
import { Field, Fieldset, Slider } from '@panux-ui/react';

<Slider.Root>
  <Slider.Thumb asChild>
    <span />
  </Slider.Thumb>
</Slider.Root>;

<Fieldset.Legend asChild>
  <legend>Contact</legend>
</Fieldset.Legend>;

<Field.Label asChild>
  <span>Display name</span>
</Field.Label>;

<Fieldset.Root asChild>
  <div role="group">
    <Fieldset.Legend asChild>
      <h3>Contact</h3>
    </Fieldset.Legend>
  </div>
</Fieldset.Root>;
```

### `legendOutsideFieldset`

A `Fieldset.Legend` renders a `<legend>`, which is only valid as a child of a `<fieldset>`. The rule reports a Legend whose nearest enclosing JSX element is a lowercase element other than `fieldset`, or a Field or Fieldset part that renders another element (`Fieldset.Description`, `Field.Root` and so on, with `asChild` provably off). That includes the single child of an `asChild` `Fieldset.Root` when it is not a `<fieldset>`: `<Fieldset.Root asChild><div role="group">` makes the div an ordinary parent, so a Legend that renders a `<legend>` in it is a legend of nothing. Give the Legend its own `asChild` and a heading (see below) or use a `<fieldset>` child.

Incorrect:

```tsx
import { Fieldset } from '@panux-ui/react';

<Fieldset.Root>
  <div>
    <Fieldset.Legend>Contact</Fieldset.Legend>
  </div>
</Fieldset.Root>;

<Fieldset.Root asChild>
  <div role="group">
    <Fieldset.Legend>Contact</Fieldset.Legend>
  </div>
</Fieldset.Root>;
```

Correct:

```tsx
import { Fieldset } from '@panux-ui/react';

<Fieldset.Root>
  <Fieldset.Legend>Contact</Fieldset.Legend>
</Fieldset.Root>;

// asChild: the single child stands in for the fieldset.
<Fieldset.Root asChild>
  <fieldset>
    <Fieldset.Legend>Contact</Fieldset.Legend>
  </fieldset>
</Fieldset.Root>;

// A Legend with its own asChild renders its child, so no <legend> is misplaced.
<Fieldset.Root asChild>
  <div role="group">
    <Fieldset.Legend asChild>
      <h3>Contact</h3>
    </Fieldset.Legend>
  </div>
</Fieldset.Root>;
```

### `labelHtmlFor`

The Field owns the label's `for`: it sets it to the id of its control and replaces any `htmlFor` (also on an `asChild` child), so an `htmlFor` there has no effect. This holds for every control a Field can own, a `NativeSelect`, a `NumberInput` and a Slider included: the Field already points the label at the control (a range Slider is named by `aria-labelledby` instead, and an `htmlFor` is just as useless there).

Incorrect:

```tsx
import { Field, Input, NativeSelect } from '@panux-ui/react';

<Field.Root>
  <Field.Label htmlFor="email">Email</Field.Label>
  <Input />
</Field.Root>;

<Field.Root>
  <Field.Label htmlFor="plan">Plan</Field.Label>
  <NativeSelect />
</Field.Root>;
```

Correct:

```tsx
import { Field, Input } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Email</Field.Label>
  <Input />
</Field.Root>;
```

### `toggleWithoutInput`

The native input is an explicit part: a `Checkbox.Root`, `Radio.Item` or `Switch.Root` throws at run time when it holds no `Checkbox.Input`, `Radio.Input` or `Switch.Input`. The rule reports a Root whose content is fully visible in the file and holds none.

Incorrect:

```tsx
import { Switch } from '@panux-ui/react';

<Switch.Root>
  <Switch.Control />
  <Switch.Label>Wi-Fi</Switch.Label>
</Switch.Root>;
```

Correct:

```tsx
import { Switch } from '@panux-ui/react';

<Switch.Root>
  <Switch.Input />
  <Switch.Control />
  <Switch.Label>Wi-Fi</Switch.Label>
</Switch.Root>;
```

### `toggleLabelTwice`

A toggle's own `Label` part and a `Field.Label` both name the same input when the toggle is the single control of its Field, and two own `Label` parts name it twice as well. Assistive technology reads the name twice (development warns `Toggle:two-labels`). The rule reports the redundant label when both are certainly rendered and native (`asChild` off). The items of a `Checkbox.Group` or `Radio.Group` are not affected: the Field label names the group, not the items.

Incorrect:

```tsx
import { Checkbox, Field } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Accept the terms</Field.Label>
  <Checkbox.Root>
    <Checkbox.Input />
    <Checkbox.Label>Accept the terms</Checkbox.Label>
  </Checkbox.Root>
</Field.Root>;
```

Correct:

```tsx
import { Checkbox, Field, Radio } from '@panux-ui/react';

// One label: the Field's.
<Field.Root>
  <Field.Label>Accept the terms</Field.Label>
  <Checkbox.Root>
    <Checkbox.Input />
    <Checkbox.Control />
  </Checkbox.Root>
</Field.Root>;

// Or the toggle's own.
<Field.Root>
  <Checkbox.Root>
    <Checkbox.Input />
    <Checkbox.Label>Accept the terms</Checkbox.Label>
  </Checkbox.Root>
</Field.Root>;

// A group's Field label and the items' labels are different names.
<Field.Root>
  <Field.Label>Size</Field.Label>
  <Radio.Group>
    <Radio.Item value="s">
      <Radio.Input />
      <Radio.Label>Small</Radio.Label>
    </Radio.Item>
  </Radio.Group>
</Field.Root>;
```

### `toggleLabelHtmlFor`

A toggle sets the `for` of its `Label` to its own input and replaces any `htmlFor` (also on an `asChild` child), so an `htmlFor` there has no effect. To point another label at the input, give the `Input` an `id`.

Incorrect:

```tsx
import { Checkbox } from '@panux-ui/react';

<Checkbox.Root>
  <Checkbox.Input />
  <Checkbox.Label htmlFor="other">Accept</Checkbox.Label>
</Checkbox.Root>;
```

Correct:

```tsx
import { Checkbox } from '@panux-ui/react';

<Checkbox.Root>
  <Checkbox.Input />
  <Checkbox.Label>Accept</Checkbox.Label>
</Checkbox.Root>;
```

### `duplicateItemValue`

Two items of one group with the same value are both shown as selected when either is. The rule reports an item whose provable `value` (a string literal; a `Checkbox.Root` with no `value` is `on`) repeats an earlier item of the same group, when both are certainly rendered.

Incorrect:

```tsx
import { Radio } from '@panux-ui/react';

<Radio.Group aria-label="Size">
  <Radio.Item value="m">
    <Radio.Input />
    <Radio.Label>Medium</Radio.Label>
  </Radio.Item>
  <Radio.Item value="m">
    <Radio.Input />
    <Radio.Label>Large</Radio.Label>
  </Radio.Item>
</Radio.Group>;
```

Correct:

```tsx
import { Radio } from '@panux-ui/react';

<Radio.Group aria-label="Size">
  <Radio.Item value="m">
    <Radio.Input />
    <Radio.Label>Medium</Radio.Label>
  </Radio.Item>
  <Radio.Item value="l">
    <Radio.Input />
    <Radio.Label>Large</Radio.Label>
  </Radio.Item>
</Radio.Group>;
```

### `valueControlWithoutPart`

A `NumberInput.Root` that holds no `NumberInput.Input`, or a `Slider.Root` that holds no `Slider.Thumb`. The Root renders no text field or thumb of its own: the part is explicit, and a Slider with no Thumb warns at run time (`Slider:thumb-count-mismatch`). The part may sit in any intrinsic element (a `Slider.Thumb` in a `Slider.Track`).

Incorrect:

```tsx
import { NumberInput, Slider } from '@panux-ui/react';

<NumberInput.Root>
  <NumberInput.Decrement />
  <NumberInput.Increment />
</NumberInput.Root>;

<Slider.Root>
  <Slider.Track>
    <Slider.Range />
  </Slider.Track>
</Slider.Root>;
```

Correct:

```tsx
import { NumberInput, Slider } from '@panux-ui/react';

<NumberInput.Root>
  <NumberInput.Input aria-label="Quantity" />
  <NumberInput.Decrement />
  <NumberInput.Increment />
</NumberInput.Root>;

<Slider.Root>
  <Slider.Track>
    <Slider.Range />
  </Slider.Track>
  <Slider.Thumb aria-label="Volume" />
</Slider.Root>;
```

### `nativeSelectAsChildNotSelect`

With `asChild` a `NativeSelect` renders onto its single child, and that child holds the options, the value and the read-only emulation, so it must be a `select`. The rule reports a lowercase element that is provably not a `select`. A component, a member expression, a custom element or several children are unknown and not reported.

Incorrect:

```tsx
import { NativeSelect } from '@panux-ui/react';

<NativeSelect asChild>
  <div />
</NativeSelect>;
```

Correct:

```tsx
import { NativeSelect } from '@panux-ui/react';

<NativeSelect asChild>
  <select>
    <option value="a">A</option>
  </select>
</NativeSelect>;

<NativeSelect asChild>
  <MySelect />
</NativeSelect>;
```

### `numberInputRootLookProp`

`variant`, `size`, `radius` and `colorScheme` on `NumberInput.Root`. The Root is a layout container: the look props belong to `NumberInput.Input` (decision 2026-12-08), which styles the field and the steppers, so on the Root they do nothing. The message names the prop to move.

Incorrect:

```tsx
import { NumberInput } from '@panux-ui/react';

<NumberInput.Root size="lg" variant="subtle">
  <NumberInput.Input aria-label="Quantity" />
</NumberInput.Root>;
```

Correct:

```tsx
import { NumberInput } from '@panux-ui/react';

<NumberInput.Root min={0} max={9}>
  <NumberInput.Input size="lg" variant="subtle" aria-label="Quantity" />
</NumberInput.Root>;
```

### `selectRootWithoutPart`

A `Select.Root` whose content is fully visible in this file and holds no `Select.Trigger`, `Select.Content`, `Select.Viewport` or `Select.Item`. The Trigger is the control, the Content is the popup, the Viewport is the listbox and the Items are the options; without one the Select cannot be used. Every missing part is named in one report. A part in a conditional or a `.map` counts as present.

Incorrect:

```tsx
import { Select } from '@panux-ui/react';

<Select.Root>
  <Select.Trigger>
    <Select.Value />
  </Select.Trigger>
</Select.Root>;
```

Correct:

```tsx
import { Select } from '@panux-ui/react';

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
</Select.Root>;
```

### `selectRootLookProp`

`variant`, `size`, `radius` and `colorScheme` on `Select.Root`. The Root renders no element and takes no look props: they belong to `Select.Trigger` (decision OQ-F4-16), which styles the field. The message names the prop to move.

Incorrect:

```tsx
import { Select } from '@panux-ui/react';

<Select.Root size="lg" variant="subtle">
  <Select.Trigger aria-label="Fruit" />
  <Select.Content>
    <Select.Viewport>
      <Select.Item value="apple">Apple</Select.Item>
    </Select.Viewport>
  </Select.Content>
</Select.Root>;
```

Correct:

```tsx
import { Select } from '@panux-ui/react';

<Select.Root>
  <Select.Trigger size="lg" variant="subtle" aria-label="Fruit" />
  <Select.Content>
    <Select.Viewport>
      <Select.Item value="apple">Apple</Select.Item>
    </Select.Viewport>
  </Select.Content>
</Select.Root>;
```

### `selectTriggerAsChildNotButton`

`Select.Trigger` with `asChild` and exactly one intrinsic child that is provably not a `button`. The Trigger sets `type="button"`, `role="combobox"` and the popup state on its child and relies on the native button's keyboard and click behavior, which a `div`, an `a` or an `input` does not provide. A component, a member expression or several children are unknown and silent.

Incorrect:

```tsx
import { Select } from '@panux-ui/react';

<Select.Root>
  <Select.Trigger asChild>
    <div>Pick</div>
  </Select.Trigger>
  <Select.Content>
    <Select.Viewport>
      <Select.Item value="apple">Apple</Select.Item>
    </Select.Viewport>
  </Select.Content>
</Select.Root>;
```

Correct:

```tsx
import { Select } from '@panux-ui/react';

<Select.Root>
  <Select.Trigger asChild>
    <button type="button">Pick</button>
  </Select.Trigger>
  <Select.Content>
    <Select.Viewport>
      <Select.Item value="apple">Apple</Select.Item>
    </Select.Viewport>
  </Select.Content>
</Select.Root>;
```

### `itemOutsideRoot`

A `Select.Item` inside a `SegmentedControl` part, or a `SegmentedControl.Item` inside a `Select` part, with only known parts and intrinsic elements between them. An Item reads its own Root's context and throws at run time under the other compound. An Item with no Root at all in the file is not reported: a caller may render it inside one.

Incorrect:

```tsx
import { SegmentedControl, Select } from '@panux-ui/react';

<SegmentedControl.Root aria-label="View">
  <Select.Item value="grid">Grid</Select.Item>
</SegmentedControl.Root>;
```

Correct:

```tsx
import { SegmentedControl } from '@panux-ui/react';

<SegmentedControl.Root aria-label="View">
  <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
</SegmentedControl.Root>;
```

## What it does not report

The policy is to report only provable misuse and to produce no false positives where the code cannot be judged. The rule is silent when:

- two controls are not both certainly rendered: one is behind a conditional, a logical expression, a `.map` callback, an array, a `{children}`-style expression, a component the rule does not know, or in a nested `Field.Root`,
- `asChild` is `false`, an expression, or may be overridden by a later spread; the child is a component, a custom element, a namespaced name or any element that is not a void element; or there are several children,
- the nearest enclosing element of a Legend is a component the rule does not know (it may render the Fieldset), the Legend has no enclosing element in the file (a helper component, a variable, a prop value), or the Legend's own `asChild` is not provably off (it renders its child, a heading say, not a `<legend>`),
- a `Field.Label`, `Field.Description` or `Field.Error` is used outside a `Field.Root`. It throws at run time, but one file can never prove it: a helper that renders the part may be rendered inside a Root by its caller. This is deliberately not linted,
- a toggle Root holds a spread, a `children` attribute, a child expression or a component the rule does not know (it may render the Input or the label), or a label is conditional, mapped or has `asChild` (it need not be a native label),
- a toggle label is used with a `Field.Label` while the toggle sits inside a component the rule does not know (it may be a group) or in a group,
- two items of a group are not both certainly rendered, are in a `.map` or a nested group, or have a value the rule cannot read (a variable, a spread),
- a toggle part (`Checkbox.Label`, `Radio.Input`, `Switch.Thumb`, a `Radio.Item` outside a `Radio.Group` and so on) is used outside its Root. It throws at run time, but one file can never prove it: a helper that renders the part may be rendered inside the Root by its caller. This is deliberately not linted, as for `Field.Label`,
- a `NumberInput.Root` or `Slider.Root` holds a spread, a `children` attribute, a child expression or a component the rule does not know (it may render the Input or the Thumb), or a `NativeSelect` or `Slider.Thumb` `asChild` has a child that is a component, a fragment or several elements,
- a `Select.Root` holds a spread, a `children` attribute, a child expression or a component the rule does not know (it may render the missing part), a `Select.Trigger` `asChild` has a child that is a component or several elements, or an Item has an unknown component between it and the other compound (it may render the right Root),
- a `Select` or `SegmentedControl` Item is used with no Root in the file. It throws at run time, but one file can never prove it, as for the toggle parts,
- the part is not imported from `@panux-ui/react` or one of its subpaths (a local `Field` is ignored; a type-only import is ignored).

## Import forms recognised

Named, aliased, namespace and subpath imports, for the compound and the flat part exports:

```tsx
import { Field, Fieldset } from '@panux-ui/react';
import { Field as F } from '@panux-ui/react/field';
import { FieldLabel, FieldsetLegend } from '@panux-ui/react';
import * as P from '@panux-ui/react'; // P.Field.Label, P.FieldLabel
```

If a report is wrong for your code, disable it on that line with a comment that says why.
