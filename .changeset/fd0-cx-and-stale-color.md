---
'@panux-ui/react': minor
---

Breaking (types): `Text` and `Heading` no longer accept React's deprecated `color` DOM prop: `TextProps` and `HeadingProps` now omit it, so a stale `<Text color="muted">` is a compile error instead of a dev-only runtime warning (use `colorScheme`). The bump stays minor because the package is pre-1.0, where a breaking change ships in a minor. The temporary stale-`color` warnings are removed. Internally, every component now merges its recipe class and `className` through one shared `cx` helper; the rendered class strings are unchanged.
