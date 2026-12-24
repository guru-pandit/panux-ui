# panux/icon-button-label

Reports icon-only buttons from `@panux-ui/react` that provably have no accessible name: an `IconButton`, `CloseButton` or `Alert.CloseButton` without a usable `label`, a `Button` that holds only an icon and is not named, a `Form.Submit` that holds only an icon and is not named, and a `SegmentedControl.Item` that holds only an icon and has no `aria-label`.

`IconButton`, `CloseButton` and `Alert.CloseButton` require a `label` in their types, and the component logs a development warning for an empty one, but neither can stop a call site that bypasses the types (JavaScript, a cast) from rendering a button a screen reader announces as just "button". A spread (`{...props}`) is not judged at all: the rule cannot see what it carries. A plain `Button` that holds only an svg has the same problem and no type to catch it. `Form.Submit` is a Button that passes no `pendingLabel`, `successLabel` or `errorLabel` to the button (the form announces them), so a submit with no text has no accessible name either. This rule is the static check for all four. It is enabled as an error by `panux.configs.recommended`.

## What it reports

The rule reports only what it can prove from the one file being linted. It stays silent whenever the answer depends on code it cannot see (see [What it does not report](#what-it-does-not-report)). It has six message ids: `missingLabel`, `emptyLabel`, `labelNotText`, `iconOnlyButtonNoName`, `iconOnlySubmitNoName` and `iconOnlySegmentNoName`.

### `missingLabel`

An `IconButton`, `CloseButton` or `Alert.CloseButton` (or the flat `AlertCloseButton`) with no `label` attribute and no spread attribute. The accessible name of each is the `label` prop; an `aria-label` does not replace it (the types omit it), so the rule reports an `aria-label` written instead of `label`.

Incorrect:

```tsx
import { IconButton } from '@panux-ui/react';

<IconButton>
  <svg aria-hidden="true" />
</IconButton>;
```

```tsx
import { CloseButton } from '@panux-ui/react';

<CloseButton onAction={close} />;
```

```tsx
import { Alert } from '@panux-ui/react';

<Alert.CloseButton onDismiss={dismiss} />;
```

Correct:

```tsx
import { Alert, CloseButton, IconButton } from '@panux-ui/react';

<Alert.CloseButton label="Dismiss" onDismiss={dismiss} />;

<IconButton label="Copy link">
  <svg aria-hidden="true" />
</IconButton>;

<CloseButton label="Close" onAction={close} />;

// A spread may carry the label, so it is not judged.
<IconButton {...props} />;
```

### `emptyLabel`

An `IconButton`, `CloseButton` or `Alert.CloseButton` whose `label` is provably empty or whitespace-only: a string (`label=""`, `label=" "`), a string in an expression container (`label={''}`) or a template literal without expressions (``label={`  `}``). A value the rule cannot evaluate is not reported: a variable, a call, a conditional (`label={cond ? 'a' : ''}`) or a template literal with expressions. A spread written after the `label` may override it, so it is not judged either.

Incorrect:

```tsx
import { CloseButton } from '@panux-ui/react';

<CloseButton label="" />;
```

```tsx
import { IconButton } from '@panux-ui/react';

<IconButton label={'   '}>
  <svg aria-hidden="true" />
</IconButton>;
```

Correct:

```tsx
import { CloseButton, IconButton } from '@panux-ui/react';

<CloseButton label="Dismiss notification" />;

// Not provably empty, so not reported.
<IconButton label={cond ? 'Copy link' : ''}>
  <svg aria-hidden="true" />
</IconButton>;
```

### `labelNotText`

An `IconButton`, `CloseButton` or `Alert.CloseButton` whose `label` is certainly not a string, so the button has no accessible name: the bare attribute (`<IconButton label>`, which JSX reads as `true`), `label={true}`, `label={false}`, `label={null}`, a numeric literal (`label={0}`), or `label={undefined}` where `undefined` is the global (a local variable named `undefined` is not judged). Anything that may be a string is not reported: a variable, a call, a conditional, a template literal, or a spread written after the `label`.

Incorrect:

```tsx
import { IconButton } from '@panux-ui/react';

<IconButton label>
  <svg aria-hidden="true" />
</IconButton>;

<IconButton label={null}>
  <svg aria-hidden="true" />
</IconButton>;
```

```tsx
import { CloseButton } from '@panux-ui/react';

<CloseButton label={undefined} onAction={close} />;
```

Correct:

```tsx
import { CloseButton, IconButton } from '@panux-ui/react';

<CloseButton label="Close" onAction={close} />;

// A variable may hold a string, so it is not reported.
<IconButton label={name}>
  <svg aria-hidden="true" />
</IconButton>;
```

### `iconOnlyButtonNoName`

A plain `Button` that has no accessible name the rule can see and holds only an icon: no children, or exactly one intrinsic `svg` element (or a react `Icon` with no non-empty `label`, `aria-label` or `aria-labelledby`) that has no `title` with content, no `text` element, no `use` element, no text and no `aria-label` or `aria-labelledby`. A `Button` is named by its text, by `aria-label`, by `aria-labelledby` or by `title`; an `svg` element inside it counts only through a `title`, and an `aria-hidden` svg adds nothing. An `aria-label`, `aria-labelledby` or `title` that is provably empty or whitespace-only names nothing and is treated as absent, and so is an empty svg `<title />`. Children that are only whitespace (`{' '}`, `{''}`) are ignored. Use `IconButton`, which requires a `label`, or name the button.

Incorrect:

```tsx
import { Button } from '@panux-ui/react';

<Button>
  <svg aria-hidden="true" />
</Button>;
```

```tsx
import { Button } from '@panux-ui/react';

<Button variant="ghost" />;
```

```tsx
import { Button } from '@panux-ui/react';

// An empty aria-label names nothing.
<Button aria-label="">
  <svg aria-hidden="true" />
</Button>;
```

```tsx
import { Button, Icon } from '@panux-ui/react';

// The react Icon counts like an svg: without a non-empty label it is decorative.
<Button>
  <Icon />
</Button>;
```

Correct:

```tsx
import { Button } from '@panux-ui/react';

<Button aria-label="Save">
  <svg aria-hidden="true" />
</Button>;

<Button aria-labelledby="save-name">
  <svg aria-hidden="true" />
</Button>;

<Button>
  <svg aria-hidden="true" /> Save
</Button>;

// The svg title names the button.
<Button>
  <svg>
    <title>Save</title>
  </svg>
</Button>;

// A use element may bring a title of its own, so it is not judged.
<Button>
  <svg>
    <use href="#save" />
  </svg>
</Button>;

import { Icon } from '@panux-ui/react';

// An Icon with a label names the button.
<Button>
  <Icon label="Save" />
</Button>;
```

### `iconOnlySubmitNoName`

A `Form.Submit` (or the flat export `FormSubmit`) that has no accessible name the rule can see and holds only an icon. The judgement is the one of [`iconOnlyButtonNoName`](#icononlybuttonnoname): no children, or exactly one intrinsic `svg` with no `title` with content, no `text`, no `use`, no text and no `aria-label` or `aria-labelledby`, and no `aria-label`, `aria-labelledby` or `title` with a value. It has its own message because the fix differs: `Form.Submit` has no `label` prop, and it passes no pending, success or error label to the button, so the name must be text, `aria-label` or `aria-labelledby` on the submit itself. A spread attribute, `asChild` that is on or unknown, a `children` or `dangerouslySetInnerHTML` attribute and any child the rule cannot see through stay silent, as for `Button`.

Incorrect:

```tsx
import { Form } from '@panux-ui/react';

<Form.Submit>
  <svg aria-hidden="true" />
</Form.Submit>;
```

```tsx
import { FormSubmit } from '@panux-ui/react';

<FormSubmit />;
```

Correct:

```tsx
import { Form } from '@panux-ui/react';

<Form.Submit>Save</Form.Submit>;

<Form.Submit aria-label="Save">
  <svg aria-hidden="true" />
</Form.Submit>;

// With asChild the child is the button, so its own name counts.
<Form.Submit asChild>
  <button type="submit">
    <svg aria-hidden="true" /> Save
  </button>
</Form.Submit>;

// A spread may carry the name, so it is not judged.
<Form.Submit {...props} />;
```

### `iconOnlySegmentNoName`

A `SegmentedControl.Item` (or the flat export `SegmentedControlItem`) that has no accessible name the rule can see and holds only an icon. A segment is not a button: it is a span holding a native radio, and its name is its text or the `aria-label` or `aria-labelledby` that lands on the radio. The judgement is the one of [`iconOnlyButtonNoName`](#icononlybuttonnoname): no children, or exactly one intrinsic `svg` with no `title` with content, no `text`, no `use`, no text and no `aria-label` or `aria-labelledby`, and no `aria-label` or `aria-labelledby` with a value on the segment. A `title` is not counted: it sits on the span, not on the radio. A spread attribute, `asChild` that is on or unknown, a `children` or `dangerouslySetInnerHTML` attribute and any child the rule cannot see through stay silent. In development the segment also warns `SegmentedControl:item-no-name`.

Incorrect:

```tsx
import { SegmentedControl } from '@panux-ui/react';

<SegmentedControl.Root aria-label="View">
  <SegmentedControl.Item value="grid">
    <svg aria-hidden="true" />
  </SegmentedControl.Item>
</SegmentedControl.Root>;
```

Correct:

```tsx
import { SegmentedControl } from '@panux-ui/react';

<SegmentedControl.Root aria-label="View">
  <SegmentedControl.Item value="grid" aria-label="Grid">
    <svg aria-hidden="true" />
  </SegmentedControl.Item>
  <SegmentedControl.Item value="list">
    <svg aria-hidden="true" /> List
  </SegmentedControl.Item>
</SegmentedControl.Root>;
```

## What it does not report

The policy is to report only provable misuse and to produce no false positives where the code cannot be judged. The rule is silent when:

- a spread attribute (`{...props}`) is on the element: it may carry the label, the `aria-label`, or anything else. For `emptyLabel` only a spread written after the `label` matters, because it may override it,
- the `label` is a variable, a call, a conditional, a template literal with expressions or any other expression that might be a non-empty string (only a `label` that is certainly not text is `labelNotText`),
- a `SegmentedControl.Item` has `asChild`, a spread, a `children` attribute, text, a component or an expression as a child, or an `svg` with a name: it is judged exactly as a `Button` is, except that `title` does not name it,
- a `Button` or `Form.Submit` has `asChild` on or not provably off (`asChild`, `asChild={true}`, `asChild={flag}`): the child is the button and decides the name,
- a `Button` or `Form.Submit` has an `aria-label`, `aria-labelledby` or `title` whose value the rule cannot read (a variable, a call), or a `children` or `dangerouslySetInnerHTML` attribute (the rule does not judge those values; only a provably empty or whitespace-only name attribute counts as absent),
- a `Button`'s or `Form.Submit`'s children are anything other than nothing or exactly one plain `svg`: text, an expression (`{icon}`), a component (`<SaveIcon />`), a fragment, several children. The `svg` is not judged when it has a `title` with content, a `text`, a `foreignObject` or a `use` element, text, an expression other than a blank one, a component child, a spread attribute, or an `aria-label` or `aria-labelledby`,
- the component is not imported from `@panux-ui/react` or one of its subpaths (a local or third-party `IconButton` is ignored; a shadowing local binding is ignored; a type-only import is ignored).

An icon button wrapped in your own helper component is judged where its JSX is written: `function Copy({ label }) { return <IconButton label={label} />; }` is fine, and the call site of `Copy` is not checked.

## Import forms recognised

Named imports, aliased imports, namespace imports and subpath imports:

```tsx
import { IconButton } from '@panux-ui/react';
import { CloseButton as Dismiss } from '@panux-ui/react/close-button';
import { Button } from '@panux-ui/react/button';
import * as P from '@panux-ui/react'; // P.IconButton, P.CloseButton, P.Button, P.Form.Submit, P.Alert.CloseButton
import { Form, FormSubmit } from '@panux-ui/react/form'; // Form.Submit and the flat FormSubmit
import { SegmentedControl, SegmentedControlItem } from '@panux-ui/react/segmented-control'; // SegmentedControl.Item and the flat SegmentedControlItem
import { Alert, AlertCloseButton } from '@panux-ui/react/alert'; // Alert.CloseButton and the flat AlertCloseButton
```

If a report is wrong for your code, disable it on that line with a comment that says why.
