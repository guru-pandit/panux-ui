# panux/control-name

Reports an `Input` or `Textarea` from `@panux-ui/react` inside a `Field.Root` that provably gives it no accessible name.

A control with no accessible name is invisible to a screen reader user, and a placeholder is not a name. Inside a Field the name normally comes from the `Field.Label`; this rule catches the Field that has none, or only an empty one. It is enabled as an error by `panux.configs.recommended`.

## What it reports

The rule reports only what it can prove from the one file being linted. It stays silent whenever the answer depends on code it cannot see (see [What it does not report](#what-it-does-not-report)).

### `fieldWithoutLabel`

The control's nearest enclosing `Field.Root` in the same file holds no `Field.Label` at all.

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

### `emptyFieldLabel`

Every `Field.Label` the Root holds is provably empty: no children, only whitespace or blank expressions (`{''}`, `{null}`), or only `aria-hidden` elements (the required indicator is one).

Incorrect:

```tsx
import { Field, Textarea } from '@panux-ui/react';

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

## What it does not report

The policy is to report only provable misuse and to produce no false positives where the code cannot be judged. The rule is silent when:

- the control has a spread attribute (`{...props}`), an `asChild` that is not provably off, an `id` (a label elsewhere may point at it), or an `aria-label`, `aria-labelledby` or `title` that is not provably empty,
- an intrinsic `<label>` element encloses the control between it and the Root (a wrapping native label names the control by implicit association),
- anything inside the Root is a component the rule does not know, a child expression such as `{children}` or a call, or a spread child: it may render the label,
- the control is not provably inside the Root in this file (it is a prop value, or held in a variable or returned from a helper below the Root),
- the `Field.Label` is in a nested `Field.Root` (it belongs to that Root, so it is neither counted for the outer control nor missing for the inner one),
- the control is not inside a `Field.Root` in this file. A standalone `Input` is never provably unnamed: a caller's `Field.Root` may reach it through context. That case is covered at run time by the development warning `FieldControl:no-name`, which includes a control that has only a placeholder.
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
