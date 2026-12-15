# @panux-ui/react

*The container for your interface.*

Styled, accessible React 19 components with zero-runtime CSS. Part of [Panux UI](https://github.com/guru-pandit/panux-ui). **Status: 0.1.0-alpha**; APIs can change between alphas.

## Install

```sh
npm install @panux-ui/react@alpha @panux-ui/tokens@alpha
```

`@panux-ui/tokens` is a dependency of this package; install it explicitly because you import its stylesheet.

- Peer dependencies: `react` and `react-dom` `^19.0.0`. React 18 is not supported.
- Node 20.19 or newer (below 23) for build tooling.
- Written in TypeScript; types ship with the package.

## Set up

Import both stylesheets once at the app root and mount `ThemeProvider` once:

```tsx
// app/layout.tsx
import '@panux-ui/tokens/styles.css';
import '@panux-ui/react/styles.css';
import { ThemeProvider } from '@panux-ui/react';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

`@panux-ui/tokens/styles.css` defines the `--panux-*` variables for the `light`, `dark` and `contrast` themes. `@panux-ui/react/styles.css` holds the component styles; without it components render with class names and no styles. `ThemeProvider` renders the `.panux-ui-theme` root, sets `data-theme` and, with no stored choice, follows the operating system.

`ThemeProvider` does not paint the page itself. In the dark and contrast themes, give your own page background and text the theme variables so the canvas does not stay white, for example `body { background: var(--panux-bg-canvas); color: var(--panux-fg-default); }`.

## Use a component

Components with sub-parts are compound: a `Root` plus named parts.

```tsx
import { Field, Input } from '@panux-ui/react';

export function EmailField() {
  return (
    <Field.Root>
      <Field.Label>Email</Field.Label>
      <Input type="email" />
      <Field.Description>We only use it to send the receipt.</Field.Description>
      <Field.Error />
    </Field.Root>
  );
}
```

An `onAction` handler may return a promise; the button reflects it as `data-state`:

```tsx
'use client';

import { Button } from '@panux-ui/react/button';

export function SaveButton({ save }: { save: () => Promise<void> }) {
  return (
    <Button onAction={save} pendingLabel="Saving…" successLabel="Saved" errorLabel="Save failed">
      Save changes
    </Button>
  );
}
```

## Imports

Import from the barrel or from a per-component subpath. Subpaths keep each import's graph to one component:

```tsx
import { Button } from '@panux-ui/react';
import { Button } from '@panux-ui/react/button';
import { ThemeProvider, useTheme } from '@panux-ui/react/theme-provider';
```

The package ships ESM and CJS builds and is marked `"sideEffects": false` for tree-shaking.

## React Server Components

The barrel carries no `"use client"` directive, so it can be imported from a Server Component. Components that need the client (the theme exports, `Announce`, the Form exports) are client entries; a function prop such as `onAction` can only be passed from a Client Component. The docs list each case.

## Accessibility and styling

- Each component follows the matching WAI-ARIA Authoring Practice: roles and states, keyboard interaction, focus management, RTL and `prefers-reduced-motion`.
- The library is checked with axe-core; this is automated testing, not a certificate of conformance. Real screen reader, Safari and Windows High Contrast checks are done by hand and are still being recorded for this alpha.
- State is exposed as `data-*` attributes (for example `data-state`, `data-disabled`, `data-theme`), never as one-off class names. Style them with plain CSS selectors.
- Appearance is driven by documented `--panux-*` CSS variables; override them with CSS or the `themeOverride` prop of `ThemeProvider`.

## Documentation

Setup per framework, theming, every component with live examples, props tables, data-attribute and CSS-variable tables: [documentation][docs].

## Related packages

- [`@panux-ui/core`](https://www.npmjs.com/package/@panux-ui/core): the headless layer under these components.
- [`@panux-ui/tokens`](https://www.npmjs.com/package/@panux-ui/tokens): design tokens and the theme contract.
- [`@panux-ui/eslint-plugin`](https://www.npmjs.com/package/@panux-ui/eslint-plugin): lint rules for provable misuse.

## Licence

MIT. See the [LICENSE](./LICENSE) file.

[docs]: https://panux-ui.vercel.app/
