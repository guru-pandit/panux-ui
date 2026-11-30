# panux/field-parts

Reports provable misuse of the `Field` and `Fieldset` parts from `@panux-ui/react`.

It is enabled as an error by `panux.configs.recommended`.

## What it reports

The rule reports only what it can prove from the one file being linted. It stays silent whenever the answer depends on code it cannot see (see [What it does not report](#what-it-does-not-report)).

### `multipleControls`

A `Field.Root` names and describes one control: its label, description and error are tied to a single control. Two or more controls (`Input`, `Textarea`) that are certainly all rendered make the second one unreachable by the Field. The rule reports every control after the first.

Incorrect:

```tsx
import { Field, Input } from '@panux-ui/react';

<Field.Root>
  <Field.Label>Name</Field.Label>
  <Input />
  <Input />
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

With `asChild` a part renders onto its single child and keeps the child's element. `Field.Label`, `Fieldset.Root` and `Fieldset.Legend` hold content (the label's text, the group's fields), so the child must be an element that can hold it. The rule reports a child that is an HTML void element (`input`, `img`, `br`, `hr` and the other elements that cannot have children), which would drop that content.

Any other element is supported by design and is not reported: a `Field.Label` rendered onto a `span` is tied to the control with `aria-labelledby` instead of `for`, a `Fieldset.Root` onto a `div` with `role="group"`, and a `Fieldset.Legend` onto a heading. Prefer the native element (`label`, `fieldset`, `legend`) when you can: it keeps click-to-focus on the label and the browser's own group semantics.

Incorrect:

```tsx
import { Fieldset } from '@panux-ui/react';

<Fieldset.Legend asChild>
  <input />
</Fieldset.Legend>;
```

Correct:

```tsx
import { Field, Fieldset } from '@panux-ui/react';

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

The Field owns the label's `for`: it sets it to the id of its control and replaces any `htmlFor` (also on an `asChild` child), so an `htmlFor` there has no effect.

Incorrect:

```tsx
import { Field, Input } from '@panux-ui/react';

<Field.Root>
  <Field.Label htmlFor="email">Email</Field.Label>
  <Input />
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

## What it does not report

The policy is to report only provable misuse and to produce no false positives where the code cannot be judged. The rule is silent when:

- two controls are not both certainly rendered: one is behind a conditional, a logical expression, a `.map` callback, an array, a `{children}`-style expression, a component the rule does not know, or in a nested `Field.Root`,
- `asChild` is `false`, an expression, or may be overridden by a later spread; the child is a component, a custom element, a namespaced name or any element that is not a void element; or there are several children,
- the nearest enclosing element of a Legend is a component the rule does not know (it may render the Fieldset), the Legend has no enclosing element in the file (a helper component, a variable, a prop value), or the Legend's own `asChild` is not provably off (it renders its child, a heading say, not a `<legend>`),
- a `Field.Label`, `Field.Description` or `Field.Error` is used outside a `Field.Root`. It throws at run time, but one file can never prove it: a helper that renders the part may be rendered inside a Root by its caller. This is deliberately not linted,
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
