---
'@panux-ui/react': minor
---

Add `CloseButton` (also at `@panux-ui/react/close-button`): the dismiss button for a dialog, a toast, a tag or a panel. It renders an `IconButton` that shows a built-in X, so it takes every `IconButton` prop (the `variant`, `size`, `colorScheme` and `radius` axes, `asChild`, the action lifecycle `onAction`, `state`, `onStateChange`, `resetAfter` and the status labels, and all DOM props). `label` is required, with no default: it becomes the `aria-label` and so the accessible name, and an empty or whitespace-only value logs `IconButton`'s development warning. `aria-label` is omitted from the props type and there is no `as` prop.

- `variant` defaults to `ghost` and `colorScheme` to `neutral`, where `Button` and `IconButton` default to `solid` and `accent`. These are prop defaults in `CloseButton` itself (the recorded exception for a component that composes another), and any value you pass wins.
- The X is an inline svg with two strokes in `currentColor`, `aria-hidden` and not focusable, drawn at seven eighths of `--panux-button-icon-size`. Pass `children` to use another icon in its place: empty children (`undefined`, `null`, booleans, an empty string, an empty fragment) give the X, anything else replaces it (including `0` and a whitespace-only string), and under `asChild` the X is never injected. As for `IconButton`, the status labels are announced, never drawn, and the `error` state draws an exclamation mark with the danger tint. `CloseButton` adds no `--panux-close-button-*` variables: it uses `Button`'s `--panux-button-*` variables.
- No `"use client"` directive: like `Button` it renders on the server. Exported from the barrel with `CloseButtonProps`.
- A `@composes icon-button` JSDoc tag on the component declares in the docs spec that it inherits the data attributes and keyboard entries of `IconButton` and, through it, `Button` (a comment-only change in the published source).
