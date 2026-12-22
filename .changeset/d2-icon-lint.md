---
"@panux-ui/eslint-plugin": minor
---

`panux/icon-button-label` now treats a `@panux-ui/react` `Icon` like an svg: `<Button><Icon /></Button>` is reported as an icon-only button with no name, and `<Icon label="Save" />` counts as named. The rule now also covers the `icon` component.
