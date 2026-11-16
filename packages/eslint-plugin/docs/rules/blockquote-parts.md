# panux/blockquote-parts

Reports provable misuse of `Blockquote.Root`, `Blockquote.Content` and `Blockquote.Caption` from `@panux-ui/react`.

`Blockquote` is a presentational compound: it has no context, so a part used in the wrong place still renders and nothing throws. This rule is the check that replaces the missing runtime error. It is enabled as an error by `panux.configs.recommended`.

## What it reports

The rule reports only what it can prove from the one file being linted. It stays silent whenever the answer depends on code it cannot see (see [What it does not report](#what-it-does-not-report)).

### `captionOutsideRoot`

A `Blockquote.Caption` renders a `<figcaption>`, which is only valid as a child of a `<figure>`. The rule reports a Caption whose nearest enclosing JSX element (Fragments including `<React.Fragment>`, conditionals, logical expressions, arrays, type assertions and `.map` callbacks are looked through) is a lowercase element other than `figure`, or a `Blockquote.Content` or `Blockquote.Caption` without `asChild`. A custom element with a hyphen in its name (`<my-figure>`) may render a figure around its content, so it is unknown and not reported.

Incorrect:

```tsx
import { Blockquote } from '@panux-ui/react';

// The parent is a div.
<div>
  <Blockquote.Caption>Ada Example</Blockquote.Caption>
</div>;

// The Caption is wrapped, so its parent is not the Root.
<Blockquote.Root>
  <Blockquote.Content>Quote</Blockquote.Content>
  <div>
    <Blockquote.Caption>Ada Example</Blockquote.Caption>
  </div>
</Blockquote.Root>;
```

Correct:

```tsx
import { Blockquote } from '@panux-ui/react';

<Blockquote.Root>
  <Blockquote.Content>Quote</Blockquote.Content>
  <Blockquote.Caption>Ada Example</Blockquote.Caption>
</Blockquote.Root>;

// Fragments and conditionals do not change the parent.
<Blockquote.Root>
  <>{showCaption && <Blockquote.Caption>Ada Example</Blockquote.Caption>}</>
</Blockquote.Root>;

// asChild: the single child stands in for the figure.
<Blockquote.Root asChild>
  <figure>
    <Blockquote.Caption>Ada Example</Blockquote.Caption>
  </figure>
</Blockquote.Root>;
```

### `asChildTagMismatch`

With `asChild` a part renders onto its single child and keeps the child's element, so the child should be the element the part would have rendered: `figure` for Root, `blockquote` for Content, `figcaption` for Caption. The rule reports a plain lowercase child (letters and digits only) with a different tag, and only when `asChild` is provably on: written as `asChild` or `asChild={true}`. The last attribute wins, as in JSX, so a spread after the last explicit `asChild` (or any spread when there is none) may change it and makes it unknown: `<X asChild {...p}>` and `<X {...p}>` are not judged, while `<X {...p} asChild>` is. A capitalised child (a component or a member expression), a hyphenated custom element and a namespaced name are unknown and are not reported.

Incorrect:

```tsx
import { Blockquote } from '@panux-ui/react';

<Blockquote.Content asChild>
  <div>Quote</div>
</Blockquote.Content>;
```

Correct:

```tsx
import { Blockquote } from '@panux-ui/react';

<Blockquote.Content asChild>
  <blockquote>Quote</blockquote>
</Blockquote.Content>;

<Blockquote.Content asChild>
  <MyQuote>Quote</MyQuote>
</Blockquote.Content>;
```

## What it does not report

The policy is to report only provable misuse and to produce no false positives where the code cannot be judged. The rule is silent when:

- a part is returned from a helper component or arrow function with no enclosing JSX element, is stored directly in a variable, is an array element, is an object property value, is yielded, or is a prop value (`footer={<Blockquote.Caption />}`); the enclosing JSX may be supplied by the caller. A tree held in a variable, passed as a call argument (`render(...)`, `useState(...)`), returned from an `if`, `switch`, `try` or loop, or otherwise handed to code the rule cannot follow is never judged beyond the elements written around the part in that same tree,
- a `Blockquote.Content` is never reported: nothing about it can be proved from one file, because the caller may place it inside a Root,
- the nearest enclosing element (for a Caption) is a component the rule does not know, because it may render a `Blockquote.Root` itself,
- a Content or Root is nested in another part in a way that is not clearly wrong (a Root inside a Content, a Root inside a Root),
- `asChild` is `false`, an expression, or may be overridden by a later spread; the child is a component, a custom element or a namespaced name; or there are several children,
- the part is not imported from `@panux-ui/react` or one of its subpaths (a local component named `Blockquote` is ignored; a shadowing local binding is ignored; a type-only import is ignored).

## Import forms recognised

Named imports, aliased imports, namespace imports and subpath imports, for both the namespace object and the flat part exports:

```tsx
import { Blockquote } from '@panux-ui/react';
import { Blockquote as Quote } from '@panux-ui/react/blockquote';
import { BlockquoteCaption } from '@panux-ui/react';
import * as P from '@panux-ui/react'; // P.Blockquote.Caption, P.BlockquoteCaption
```

If a report is wrong for your code, disable it on that line with a comment that says why.
