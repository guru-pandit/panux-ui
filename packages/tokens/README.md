# @panux-ui/tokens

Design tokens and the theme contract for [Panux UI](https://github.com/guru-pandit/panux-ui). **Status: 0.1.0-alpha**; token names and values can change between alphas.

## Install

```sh
npm install @panux-ui/tokens@alpha
```

You get it automatically with `@panux-ui/react`. Install it directly to read the tokens from your own CSS or TypeScript, or to build a theme.

## The stylesheet

```tsx
import '@panux-ui/tokens/styles.css';
```

The stylesheet defines every `--panux-*` CSS variable on a `.panux-ui-theme` root. The color variables change with `data-theme` on that root (`light`, `dark` or `contrast`); an element with no `data-theme` gets the light values. The other variables (space, type, radius, motion, sizes) are the same in every theme, apart from the few a media query or the density setting changes.

```css
.card {
  background: var(--panux-bg-canvas);
  padding: var(--panux-space-4);
}
```

`@panux-ui/react`'s `ThemeProvider` renders the `.panux-ui-theme` root and sets `data-theme` for you.

## The typed contract

The same tokens are available in TypeScript as `var(--panux-...)` references, so a style written with them follows the theme:

```ts
import { colorVars, staticVars, media, themeClassName } from '@panux-ui/tokens';

colorVars.accent.solid; // "var(--panux-accent-solid)"
staticVars.space['4']; // "var(--panux-space-4)"
themeClassName; // "panux-ui-theme"
media.md; // "(min-width: ...)"
```

Other exports: `densityVars`, `primitiveColors`, `primitiveScale`, and the types `ColorContract`, `StaticContract`, `ThemeMode` and `ThemeOverride` (a partial set of raw color values that `ThemeProvider` applies at run time through its `themeOverride` prop).

Breakpoints are not CSS variables, because `var()` is invalid inside a media query; use `media` instead.

The full token list, with the value of each token in each theme, is on the [Tokens page of the documentation][docs-tokens].

## Licence

MIT. See the [LICENSE](./LICENSE) file.

[docs-tokens]: https://panux-ui.vercel.app/docs/theming/tokens
