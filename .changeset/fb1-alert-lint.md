---
'@panux-ui/eslint-plugin': minor
---

`panux/icon-button-label` now also checks `Alert.CloseButton` (and the flat `AlertCloseButton`): like `IconButton` and `CloseButton` it needs a non-empty `label`, so a missing, empty or non-text `label` is reported. The rule now also covers the `alert` component.
