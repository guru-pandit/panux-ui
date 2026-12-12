---
"@panux-ui/react": patch
"@panux-ui/core": patch
"@panux-ui/tokens": patch
"@panux-ui/eslint-plugin": patch
---

Declare `engines.node` (`>=20.19 <23`) on all four packages, point `homepage` at the documentation site, and make `@vanilla-extract/css` a dependency of `@panux-ui/react`, because `@vanilla-extract/recipes` needs it at runtime. The eslint rule `meta.docs.url` now points at the deployed documentation address.
