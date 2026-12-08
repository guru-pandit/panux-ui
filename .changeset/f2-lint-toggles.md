---
'@panux-ui/eslint-plugin': minor
---

Extend `panux/control-name` and `panux/field-parts` to `Checkbox` (with `Checkbox.Group`), `Radio` (`Radio.Group` and `Radio.Item`) and `Switch`, under the same policy as before: only provable misuse is reported and anything the one file cannot show stays silent.

- `panux/control-name` gains `toggleWithoutName` and `emptyToggleLabel` for a `Checkbox.Root`, `Radio.Item` or `Switch.Root` with no label of its own, no name on its `Input` and, for a single Checkbox or Switch that is the control of a `Field.Root`, no Field label. A `Field.Label` names only that single control, never an item of a group. It also reports a `Checkbox.Group` or `Radio.Group` inside a `Field.Root` that has no `Field.Label` or only empty ones (`fieldWithoutLabel`, `emptyFieldLabel`). A single toggle outside any Field and group is not reported, as for a standalone `Input`.
- `panux/field-parts` gains `toggleWithoutInput` (a toggle Root with no `Input` part), `toggleLabelTwice` (two own labels, or an own label and the `Field.Label` of the Field it is the control of), `toggleLabelHtmlFor` (`htmlFor` on a toggle label, which the toggle replaces) and `duplicateItemValue` (two items of a group with the same provable value). A group counts as one control for `multipleControls`, and the toggle Roots, groups and labels join the `asChild` void-tag check.
