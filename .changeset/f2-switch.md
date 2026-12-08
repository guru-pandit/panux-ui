---
'@panux-ui/core': minor
'@panux-ui/react': minor
---

Add `Switch` (also at `@panux-ui/react/switch`, built on the headless `@panux-ui/core/switch` client entry): a compound on/off setting with the parts `Switch.Root`, `Switch.Input`, `Switch.Control`, `Switch.Thumb` and `Switch.Label`. The react parts have no `"use client"` directive and render a native `<input type="checkbox" role="switch">` laid over the whole root, so the label and the track are one hit area that is never under the minimum target size.

- State is `checked` / `defaultChecked` / `onCheckedChange` (a recorded exception to the `value` trio, because `value` is the string the native input submits); an uncontrolled switch returns to its default on a form reset.
- `onAction(checked, event)` gives it the lifecycle of an action button: the flip is optimistic, clicks are ignored while it is pending, a rejection reverts the switch (through `onCheckedChange` with the previous value), and `data-state` is `idle | pending | success | error` (`state` / `onStateChange` control it; `resetAfter` defaults to 2000 ms). `pendingLabel`, `successLabel` and `errorLabel` are announced politely when the state changes to them; there is no built-in text. A pending thumb is dimmed and pulses (not under reduced motion), a success shows a check on the thumb, and an error draws the thicker danger edge.
- Axes: `size` (`sm | md | lg`), `colorScheme` (`accent | neutral | danger | success | warning`) and `radius` (`none | sm | md | lg | full`, default `md`: the track is a rounded rectangle with a square-ish thumb, not a pill; `full` gives the pill); there is no `variant`. The defaults live in the recipe. Nine component-tier variables: `--panux-switch-bg`, `-border-color`, `-accent`, `-thumb`, `-size`, `-width`, `-gap`, `-font-size` and `-radius`.
- State is exposed as `data-state`, the presence attribute `data-checked` and the Field vocabulary (`data-invalid`, `data-validating`, `data-required`, `data-disabled`, `data-readonly`) on every part. The thumb moves with logical offsets, so it mirrors in right-to-left. Forced colors, the contrast theme, density and reduced motion are handled in the recipe, and no new token is added.
- Inside a `Field.Root` a switch registers with the Field like any native control.
