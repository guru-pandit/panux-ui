---
'@panux-ui/core': minor
'@panux-ui/react': minor
---

Add `Radio` (also at `@panux-ui/react/radio`, built on the headless `@panux-ui/core/radio-group` client entry): a compound radio with the parts `Radio.Group`, `Radio.Item`, `Radio.Input`, `Radio.Control`, `Radio.Indicator` and `Radio.Label`. The react parts have no `"use client"` directive and render a native `<input type="radio">` laid over the whole item, so the label and the ring are one hit area that is never under the minimum target size.

- State lives on `Radio.Group` as `value` / `defaultValue` / `onValueChange` (the selected value; an uncontrolled group returns to its default on a form reset), with one shared `name`, `required`, `disabled`, `readOnly`, `invalid` and `orientation`. The keyboard is the browser's native radio navigation: one tab stop, arrow keys move and select.
- Axes on `Radio.Item`: `variant` (`solid | outline`, default `outline`: `solid` fills the unselected ring with the subtle surface, `outline` leaves it transparent), `size` (`sm | md | lg`) and `colorScheme` (`accent | neutral | danger | success | warning`); a radio is always round, so there is no `radius`. The defaults live in the recipe. Eight component-tier variables: `--panux-radio-bg`, `-border-color`, `-accent`, `-mark`, `-size`, `-gap`, `-font-size` and `-mark-size`.
- A selected radio is a ring with a smaller private dot in the scheme color (not a filled disc). State is exposed as the presence attribute `data-checked` plus the Field vocabulary (`data-invalid`, `data-validating`, `data-required`, `data-disabled`, `data-readonly`); forced colors, the contrast theme, density and reduced motion are handled in the recipe, and no new token is added.
- Core: add the headless `@panux-ui/core/radio-group` client entry (`RadioGroup`, `RadioItem` and their input, control, indicator and label parts) that the react `Radio` is built on.
- Inside a `Field.Root` the group registers as the Field's one control, is named by the Field's label through `aria-labelledby`, and validates on change.
