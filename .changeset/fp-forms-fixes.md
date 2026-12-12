---
'@panux-ui/core': patch
'@panux-ui/react': patch
---

Fix a form reset leaving the hidden native select of `Select` (and the native input of the other form controls) at the value the browser reset it to: the write-back that follows a reset was cancelled by the re-render the reset causes, so a required `Select` blocked submit and `FormData` lost the value after a client-side navigation. A `Checkbox`, `Radio` or `Switch` inside a `Field` no longer has a hit area as wide as the field: only the control and its label respond to a click. In forced-colors mode the `NumberInput` steppers no longer paint over the rounded end of the input's border.
