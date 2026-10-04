import { colorVars } from '@panux-ui/tokens';
import { createGlobalThemeContract } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { focusRingStyle } from '../styles/focusRing.css';
import { link } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract — copies `Text.css.ts`'s/
 * `Code.css.ts`'s shape (the template for this Typography category, see
 * .claude/context/architecture.md §Design Token System and
 * .claude/context/coding-standards.md's naming-convention row), narrowed to
 * the FOUR-token set the approved `Link` plan fixes exactly (plan items D5
 * ("no visited token, no visited color") and D6 ("hover never changes color")):
 * `color`, `decorationThickness`, `decorationThicknessHover`,
 * `underlineOffset`. `Link` has no `fontSize`/`fontWeight`/`lineHeight`/
 * `letterSpacing` token — a link is a fragment inside someone else's type
 * context, so every font metric inherits (same reasoning as `Em`/`Mark`/
 * `Code`).
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as
 * every other Typography component's own token contract:
 * `createThemeContract` routes through this package's `identifiers` option
 * (`panuxUiIdentifiers`), which always appends a hash, turning a documented
 * `--panux-link-color` into an undocumentable `--panux-link-color-<hash>`.
 * `createGlobalThemeContract` returns `var(--<name>)` for exactly the literal
 * string written.
 *
 * There is deliberately no `:visited` token and no visited color (D5 ("no visited token, no visited color")): a
 * visited-state color needs a token pairing that clears contrast on every
 * surface, and history-dependent styling is what browsers already restrict
 * for privacy. Hover never changes the color (D6 ("hover never changes
 * color")): the base `:hover` rule only thickens the underline, and on
 * `standalone` it also reveals it, so a hover state can never introduce a
 * contrast regression.
 */
const LINK_VAR_NAMES = {
  color: 'panux-link-color',
  decorationThickness: 'panux-link-decoration-thickness',
  decorationThicknessHover: 'panux-link-decoration-thickness-hover',
  underlineOffset: 'panux-link-underline-offset',
} as const;

export const linkVars = createGlobalThemeContract(LINK_VAR_NAMES);

// `link`'s declared type is `StyleRule`, which admits a bare `number` for
// most properties and types `:hover` as an open rule — but the runtime
// values below are always token `var(...)` strings, and `vars` requires a
// `string`. Same cast pattern as `Text.css.ts`'s `bodyMetrics` reads and
// `Code.css.ts`'s `inlineCode` reads.
const linkHover = link[':hover'] as { textDecorationThickness: string };

export const linkRecipe = recipe({
  base: [
    // The shared `:focus-visible` ring (D8 ("shared focus ring and forced-colors LinkText/VisitedText")) — `Link` is its first consumer.
    // A vanilla-extract style array deep-merges its plain objects into one
    // class, so this object's `@media (forced-colors: active)` block (outline
    // -> `Highlight`) and the `@media` block on the object below (color ->
    // `LinkText`) merge key by key into one compiled `@media (forced-colors:
    // active)` block. A `{...a, ...b}` spread would let the later `'@media'`
    // key overwrite the earlier one, which is why this is an array.
    focusRingStyle,
    {
      // `color` is declared exactly ONCE here, reading `--panux-link-color`
      // — every `colorScheme` step below only reassigns the var, never
      // redeclares `color`. Outside `@media (forced-colors: active)` there
      // is no `:hover`/`:visited` rule that sets `color`, on purpose (D5 ("no visited token, no visited color") and D6 ("hover never changes color")).
      color: linkVars.color,
      textDecorationThickness: linkVars.decorationThickness,
      textUnderlineOffset: linkVars.underlineOffset,
      vars: {
        // Defaults FROM the shared `link` role object, so it stays
        // load-bearing (a second independent literal here could silently
        // drift — see `../styles/styles.test.ts`'s describe block "styles/typography.css — link (shape/drift guard)").
        [linkVars.decorationThickness]: link.textDecorationThickness as string,
        [linkVars.decorationThicknessHover]: linkHover.textDecorationThickness,
        [linkVars.underlineOffset]: link.textUnderlineOffset as string,
        // `color` is NEVER assigned here: `colorScheme` is the ONLY thing
        // that ever assigns `linkVars.color`, and `defaultVariants`
        // guarantees a `colorScheme` step always applies.
      },
      // Hover changes the underline THICKNESS only (D6 ("hover never changes color")): hairline -> thin,
      // no transition, never a color change.
      ':hover': {
        textDecorationThickness: linkVars.decorationThicknessHover,
      },
      // D8 ("shared focus ring and forced-colors LinkText/VisitedText") — under forced-colors every author `color` is discarded for
      // links unless it names a system color: `LinkText` for an unvisited
      // link and `VisitedText` for a visited one (the only place `:visited`
      // is styled at all — the OS, not this library, decides what "visited"
      // means there). `Highlight` for the focus ring is the sibling block in
      // `focusRingStyle`.
      '@media': {
        '(forced-colors: active)': {
          color: 'LinkText',
          ':visited': {
            color: 'VisitedText',
          },
        },
      },
    },
  ],
  variants: {
    // `variant` declares `text-decoration-line` directly (no component token
    // for it — the four-token contract above is fixed), so each step owns
    // that property outright and `base` never declares it.
    variant: {
      // Default (D1 ("inline is the default and always underlined")) — always underlined, at rest and on hover. A link
      // embedded in running text must not rely on color alone: its color vs
      // the surrounding body text is 2.88:1 in light and 1.21:1 in dark
      // (recorded in `packages/tokens/src/primitives/colors.test.ts`), both
      // below the 3:1 WCAG 1.4.1 needs from color alone.
      inline: {
        textDecorationLine: 'underline',
      },
      // Not underlined at rest — for links that are not embedded in running
      // text (nav rows, footers, lists of links), where position carries the
      // cue. The underline appears on `:hover` and `:focus-visible`, and
      // under forced-colors it is forced on at rest, since a system-colored
      // link with no underline is not distinguishable from plain text.
      standalone: {
        textDecorationLine: 'none',
        ':hover': {
          textDecorationLine: 'underline',
        },
        ':focus-visible': {
          textDecorationLine: 'underline',
        },
        '@media': {
          '(forced-colors: active)': {
            textDecorationLine: 'underline',
          },
        },
      },
    },
    // Same six-step value set as `Text`'s `colorScheme` (Q5 ("colorScheme value set extended")): every step
    // ONLY assigns `linkVars.color` via `vars`, reading a semantic token
    // (never a primitive). Default is `accent`, unlike `Text`'s `neutral`,
    // so a bare `<Link>` reads as a link.
    colorScheme: {
      neutral: { vars: { [linkVars.color]: colorVars.fg.default } },
      muted: { vars: { [linkVars.color]: colorVars.fg.muted } },
      accent: { vars: { [linkVars.color]: colorVars.accent.text } },
      danger: { vars: { [linkVars.color]: colorVars.danger.text } },
      success: { vars: { [linkVars.color]: colorVars.success.text } },
      warning: { vars: { [linkVars.color]: colorVars.warning.text } },
    },
  },
  defaultVariants: {
    variant: 'inline',
    colorScheme: 'accent',
  },
});

// No exported `LinkVariants = RecipeVariants<typeof linkRecipe>` type here,
// same reasoning as `Text.css.ts`/`Code.css.ts`: every `RecipeVariants`-
// derived shape was verified to break `react-docgen-typescript`'s prop-table
// extraction. `Link.tsx` hand-declares its unions instead.
