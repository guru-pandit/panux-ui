# @panux-ui/core

Headless primitives, hooks and context behind [Panux UI](https://github.com/guru-pandit/panux-ui). No styles. **Status: 0.1.0-alpha**; APIs can change between alphas.

## Which package do I want?

- **Building an app?** Use [`@panux-ui/react`](https://www.npmjs.com/package/@panux-ui/react). It is the styled layer built on this package, and you do not need to install this one.
- **Building your own design system or a component this library does not have?** Use this package for the behavior (state, focus, ARIA wiring, `asChild`) and bring your own styles.

## Install

```sh
npm install @panux-ui/core@alpha
```

Peer dependencies: `react` and `react-dom` `^19.0.0`. Node 20.19 or newer (below 23) for build tooling.

## Use

```tsx
import { useControllableState } from '@panux-ui/core';

export function Counter({ value, defaultValue = 0, onChange }: {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
}) {
  const [count, setCount] = useControllableState({ value, defaultValue, onChange, name: 'Counter' });
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

`value` makes it controlled, `defaultValue` makes it uncontrolled; the hook warns in development if a component switches between the two.

`Slot` is the primitive behind every `asChild` prop: it merges its props and ref onto its single child element instead of rendering a node of its own.

```tsx
import { Slot } from '@panux-ui/core/slot';

export function Clickable({ children }: { children: React.ReactElement }) {
  return <Slot onClick={() => console.log('clicked')}>{children}</Slot>;
}
```

## What is in it

- **Primitives:** `Slot`, `Portal`, `VisuallyHidden`.
- **Hooks:** `useControllableState`, `useMergedRefs`, `useAction`, `useDismissable`, `useFocusTrap`, `useScrollLock`.
- **Headless parts** (state and ARIA wiring, no styling), exported flat: for example `FieldRoot`, `FieldLabel`, `CheckboxRoot`, `RadioGroup`, `RadioItem`, `FormRoot`, `ActionButton`, plus the Switch, Slider, Select, NumberInput and SegmentedControl parts.
- **Utilities:** `announce` (live-region announcements), `getButtonStateProps`, `getLayers`, `pushLayer` and `isTopLayer`.

Import from the barrel or from a subpath such as `@panux-ui/core/use-controllable-state`. The package is ESM and CJS and marked `"sideEffects": false`. `Slot` and `VisuallyHidden` have no client directive; `Portal`, hooks and stateful parts are client code and carry `"use client"` in their entries.

## Documentation

See the [Panux UI documentation][docs].

## Licence

MIT. See the [LICENSE](./LICENSE) file.

[docs]: https://panux-ui.vercel.app/
