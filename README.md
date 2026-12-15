# Panux UI

*The container for your interface.*

An accessible, themeable React 19 component library with zero-runtime CSS. It works in React Server Components and the Next.js App Router.

**Status: 0.1.0-alpha.** This is a first alpha. Expect API changes between alphas; each one is recorded in a changeset. See [Alpha caveats](#alpha-caveats).

## What sets it apart

1. **Async state is a lifecycle.** An `onAction` handler may return a promise. The outcome is exposed as one `data-state` (`idle | pending | success | error`), plus `aria-busy` and a polite announcement.
2. **A contract tools can check.** Props, parts, data attributes and CSS variables are published as a machine-readable spec (`llms.txt`, `panux.spec.json`), and `@panux-ui/eslint-plugin` reports provable misuse.
3. **Styling is CSS variables and `data-*` attributes.** No style-prop surface and no runtime CSS-in-JS.
4. **Defaults adapt to context.** Density, coarse-pointer target sizes, container-width layout, RTL, forced colors, a `contrast` theme and reduced motion.

## Install

```sh
npm install @panux-ui/react@alpha @panux-ui/tokens@alpha
```

Requires React 19 (`react` and `react-dom` `^19.0.0`) and Node 20.19 or newer (below 23) for tooling. React 18 is not supported.

## Use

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

Then use components:

```tsx
import { Container, Heading, Stack, Text } from '@panux-ui/react';

export default function Page() {
  return (
    <Container size="md">
      <Stack gap="md">
        <Heading level={1} size="xl">
          Welcome
        </Heading>
        <Text colorScheme="muted">The container for your interface.</Text>
      </Stack>
    </Container>
  );
}
```

Setup for Next.js and Vite, theming and every component are in the [documentation][docs].

## Packages

| Package | Release | Purpose |
| --- | --- | --- |
| [`@panux-ui/react`](packages/react) | public, 0.1.0-alpha | Styled components |
| [`@panux-ui/core`](packages/core) | public, 0.1.0-alpha | Headless primitives and hooks |
| [`@panux-ui/tokens`](packages/tokens) | public, 0.1.0-alpha | Design tokens and the theme contract |
| [`@panux-ui/eslint-plugin`](packages/eslint-plugin) | public, 0.1.0-alpha | Lint rules for provable misuse |
| [`@panux-ui/icons`](packages/icons) | private | Icon set, not published in this alpha |
| [`@panux-ui/cli`](packages/cli) | private | Scaffolding, not published in this alpha |

## Documentation

[Documentation site][docs]. The docs source is `apps/docs`; each component page has live examples, props tables and data-attribute and CSS-variable tables.

## Develop

Needs Node 20.19+ (below 23) and pnpm (`corepack enable`).

```sh
pnpm install
pnpm dev     # watch mode across the workspace
pnpm build   # build every package
pnpm test    # run every test suite
```

Project structure, versioning and the full command list are in [docs/PROJECT-STRUCTURE.md](docs/PROJECT-STRUCTURE.md). Contributor and agent rules are in [CLAUDE.md](CLAUDE.md). Report bugs on the [issue tracker](https://github.com/guru-pandit/panux-ui/issues).

## Alpha caveats

- Public APIs can change between alphas.
- `@panux-ui/icons` and `@panux-ui/cli` are not published, so `npx panux add <component>` does not exist yet.
- Every package is published under the `alpha` dist-tag, so install with `@alpha` (for example `npm install @panux-ui/react@alpha`).
- Some manual checks (real screen readers, Safari, Windows High Contrast) are recorded as pending in the repository's progress notes.

## Licence

MIT. See [LICENSE](LICENSE).

[docs]: https://panux-ui.vercel.app/
