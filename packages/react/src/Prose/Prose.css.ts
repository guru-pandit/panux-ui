import { colorVars, staticVars } from '@panux-ui/tokens';
import {
  createGlobalThemeContract,
  globalStyle,
  type GlobalStyleRule,
  type StyleRule,
} from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { focusRingStyle } from '../styles/focusRing.css';
import { descriptionDetails, descriptionList, descriptionTerm } from '../styles/descriptionList';
import { kbdRule } from '../styles/kbd';
import { listItem, listMarker, listMarkerType, listRoot } from '../styles/list';
import { splitStyleRule } from '../styles/splitStyleRule';
import { tableCaption, tableCell, tableHeaderCell, tableRoot } from '../styles/table';
import {
  blockquote,
  bodyMetrics,
  em,
  heading1,
  heading1Metrics,
  heading2,
  heading2Metrics,
  heading3,
  heading3Metrics,
  heading4,
  heading4Metrics,
  heading5,
  heading5Metrics,
  heading6,
  heading6Metrics,
  inlineCode,
  link,
  mark,
  textBase,
} from '../styles/typography.css';

/**
 * `Prose` styles RAW descendant HTML it does not render (MDX, CMS or markdown
 * output). It owns two things: the vertical rhythm between its direct children
 * and the line length (`measure`). Panux components placed inside keep their
 * own styling. This file is a cascade, not a set of component classes, so how
 * it is built matters more than usual. The design, in the order it was decided:
 *
 * 1. ONE class on the root, from the recipe. Every descendant rule is a
 *    `globalStyle` whose selector is written in terms of that class (`R`
 *    below, read from `proseRecipe.classNames.base`). No other class is ever
 *    emitted, and in particular never a literal `.prose` (that would collide
 *    with Tailwind Typography and Fumadocs, which own that name).
 *
 * 2. TYPOGRAPHIC RULES ARE ZERO SPECIFICITY. Each is
 *    `:where(.R) :where(<element>) :not(:where(<island>))`, which computes to
 *    (0,0,0), or (0,0,1) for the one `::marker` rule. A Panux component's own
 *    class (0,1,0) therefore beats Prose for every property both declare, and
 *    a consumer's one-class override beats Prose too. A property that Prose
 *    sets and the component does not would show through, so the real-build test
 *    titled "every property Prose declares for an element is also declared by the matching Panux component (G-P11)"
 *    pins that every property Prose declares for an element is also declared
 *    by the matching component. Prose never uses a class-based exclusion for
 *    Panux components and never an `[class*=panux-]` selector.
 *
 * 3. SPACING IS THE ONE DELIBERATE EXCEPTION, at (0,2,0) and (0,2,1), written
 *    as the doubled class `.R.R > …`. Spacing has to beat a Panux component's
 *    own `margin: 0` (0,1,0) so that a component placed as a direct child still
 *    gets the rhythm. It sets `margin-block` only, uses the child combinator
 *    only (it never reaches below the direct children), and a per-child
 *    override is to set `--panux-prose-flow-space` on that child. It applies to
 *    a `data-prose-ignore` child as well, so an island keeps its place in the
 *    rhythm. Rhythm inside list items, blockquotes, `dd` and figures is the
 *    zero-specificity kind (`:where(.R) :where(li, blockquote, dd) > :where(*
 *    + *)`), so a nested component's own margin wins.
 *
 * 4. THE OPT-OUT IS `data-prose-ignore`. Every typographic rule carries
 *    `:not(:where(.R [data-prose-ignore], .R [data-prose-ignore] *))`, so an
 *    element with that attribute, and everything inside it, is untouched. The
 *    exclusion is scoped to the root class on purpose: there is no global
 *    `[data-prose-ignore]` selector, and no `not-prose` class is honoured
 *    anywhere, scoped or not (a Tailwind Typography user puts
 *    `className="not-prose"` on the Prose root, which is their utility's job,
 *    and `data-prose-ignore` on islands). A `Prose` nested inside an island is
 *    NOT supported in v1: the outer exclusion also matches the inner Prose's
 *    descendants, so it renders unstyled. A `Prose` nested directly inside
 *    another `Prose` works, because the inner root re-seeds every variable.
 *
 * 5. COMPONENT-TIER VARIABLES. Fourteen, through `createGlobalThemeContract`
 *    (NOT `createThemeContract`, whose hashing would turn a documented name into
 *    `--panux-prose-measure-<hash>`; see `Text.css.ts`). The `base` rule seeds
 *    ALL fourteen, so a nested Prose never inherits an outer one's values; the
 *    size and measure steps only reassign variables, and the default steps are
 *    explicit empty ones so the recipe keys stay 1:1 with the public unions. The
 *    heading sizes are variables (`--panux-prose-h1-font-size` … `h6`), one per
 *    level, because a single `--panux-prose-heading-size` could not carry six
 *    different sizes. Every value is a semantic or static token.
 *
 * 6. WHAT IS REUSED. `link` + `focusRingStyle`, `blockquote`, `mark`, `em`,
 *    `inlineCode` (minus `fontSize` and `lineHeight`, which only `pre` uses),
 *    `textBase`, `bodyMetrics` and the `heading*` and `*Metrics` objects come
 *    from `../styles/` unchanged.
 *    Those that carry a pseudo or an `@media` block (`link`, `focusRingStyle`,
 *    `mark` + its forced-colors copy) go through `splitStyleRule`, which keeps
 *    the pseudo inside the `:where()` and keeps the forced-colors outline that
 *    vanilla-extract would otherwise drop silently. New Prose-only declarations
 *    stay in this file.
 *
 * 7. NOTHING DEPENDS ON A PREFLIGHT. Every property a browser's stylesheet or
 *    Tailwind's preflight would otherwise decide (margins on p, headings,
 *    lists, blockquote, figure, pre, dl, dd, hr; list-style-type; list
 *    padding; table border-collapse; media display; sub, sup and small) is
 *    declared here. Storybook, which has no Tailwind, is the reference
 *    rendering. The one inherent limit of zero specificity: a stylesheet that
 *    sets the same property on a bare element selector, outside a cascade
 *    layer, (0,0,1) for example `ul { list-style: none }`, outranks it. Tailwind
 *    4 puts its preflight in a cascade layer, which an unlayered rule beats.
 *    One declared exception to "nothing depends on a preflight": a TYPED
 *    `<ol type="A">` keeps the browser's own marker mapping (only `ol:not([type])`
 *    is declared), so it shows no marker under any list-style reset (see the
 *    Lists block below).
 *
 * 8. LOGICAL PROPERTIES, with two physical exceptions: `caption-side: bottom` and
 *    `overflow-x: auto` on `pre` (neither has a widely supported logical form
 *    yet). `vertical-align` takes keywords and is not directional. No generated content: no
 *    `content`, no `quotes`, no `::before` or `::after`. `font-style` is set on
 *    `em` only. Running text (paragraphs, headings, lists, table cells) does not
 *    set `color`; it inherits the root's. Elements that carry their own surface
 *    or role (links, mark, inline code, pre, kbd, blockquote, figcaption, caption
 *    and list markers) set theirs.
 *
 * Real-build guards G-P1 to G-P15, G-P6b and G-P12b in
 * `../../scripts/verify-css-scoping.test.ts` pin all of the above against the
 * compiled `prose.css`.
 */
const PROSE_VAR_NAMES = {
  measure: 'panux-prose-measure',
  color: 'panux-prose-color',
  fontSize: 'panux-prose-font-size',
  lineHeight: 'panux-prose-line-height',
  flowSpace: 'panux-prose-flow-space',
  headingSpace: 'panux-prose-heading-space',
  headingGap: 'panux-prose-heading-gap',
  listIndent: 'panux-prose-list-indent',
  h1FontSize: 'panux-prose-h1-font-size',
  h2FontSize: 'panux-prose-h2-font-size',
  h3FontSize: 'panux-prose-h3-font-size',
  h4FontSize: 'panux-prose-h4-font-size',
  h5FontSize: 'panux-prose-h5-font-size',
  h6FontSize: 'panux-prose-h6-font-size',
} as const;

export const proseVars = createGlobalThemeContract(PROSE_VAR_NAMES);

// The shared role objects are typed `StyleRule`, which admits a bare `number`
// for most properties, while `vars` needs a `string`; the runtime values are
// always token `var(...)` strings. Same cast pattern as `Text.css.ts`.
const bodyFontSize = bodyMetrics.fontSize as string;
const bodyLineHeight = bodyMetrics.lineHeight as string;

const space = staticVars.space;
const fontSize = staticVars.font.size;

export const proseRecipe = recipe({
  base: {
    // The root sets only what inherits down to ordinary text, plus the line
    // length. NO margin (the consumer places the container), and nothing that a
    // Panux component inside would wrongly inherit beyond ordinary inheritance.
    maxInlineSize: proseVars.measure,
    color: proseVars.color,
    fontFamily: staticVars.font.family.ui,
    fontSize: proseVars.fontSize,
    lineHeight: proseVars.lineHeight,
    overflowWrap: 'break-word',
    textAlign: 'start',
    vars: {
      // All fourteen are seeded here, in the base rule, so a nested Prose
      // resets every one and never inherits its parent's size or measure.
      [proseVars.measure]: staticVars.measure.default,
      [proseVars.color]: textBase.color as string,
      [proseVars.fontSize]: bodyFontSize,
      [proseVars.lineHeight]: bodyLineHeight,
      [proseVars.flowSpace]: space['4'],
      [proseVars.headingSpace]: space['8'],
      [proseVars.headingGap]: space['3'],
      [proseVars.listIndent]: space['6'],
      [proseVars.h1FontSize]: heading1Metrics.fontSize as string,
      [proseVars.h2FontSize]: heading2Metrics.fontSize as string,
      [proseVars.h3FontSize]: heading3Metrics.fontSize as string,
      [proseVars.h4FontSize]: heading4Metrics.fontSize as string,
      [proseVars.h5FontSize]: heading5Metrics.fontSize as string,
      [proseVars.h6FontSize]: heading6Metrics.fontSize as string,
    },
  },
  variants: {
    // Every step below ONLY reassigns variables. The properties that read them
    // are declared once, in `base` above and in the element rules further down.
    size: {
      // No-op: the base seeds ARE the md look. Kept as an explicit empty step
      // so `Object.keys(proseRecipe.classNames.variants.size)` stays 1:1 with
      // the public union (see Prose.css.test.ts).
      md: {},
      lg: {
        vars: {
          [proseVars.fontSize]: fontSize.lg,
          [proseVars.flowSpace]: space['5'],
          [proseVars.headingSpace]: space['10'],
          [proseVars.headingGap]: space['4'],
          // One step up the font scale for every heading level; h1 reaches the
          // new `5xl` token.
          [proseVars.h1FontSize]: fontSize['5xl'],
          [proseVars.h2FontSize]: fontSize['4xl'],
          [proseVars.h3FontSize]: fontSize['3xl'],
          [proseVars.h4FontSize]: fontSize['2xl'],
          [proseVars.h5FontSize]: fontSize.xl,
          [proseVars.h6FontSize]: fontSize.lg,
        },
      },
    },
    measure: {
      narrow: { vars: { [proseVars.measure]: staticVars.measure.narrow } },
      // No-op: the base seeds the default measure. Explicit empty step, as above.
      default: {},
      wide: { vars: { [proseVars.measure]: staticVars.measure.wide } },
      none: { vars: { [proseVars.measure]: 'none' } },
    },
  },
  defaultVariants: {
    size: 'md',
    measure: 'default',
  },
});

// No exported `RecipeVariants` type here, same reasoning as `Text.css.ts`:
// every derived shape was verified to break `react-docgen-typescript`'s
// prop-table extraction. `Prose.tsx` hand-declares its unions instead.

// ---------------------------------------------------------------------------
// Descendant rules. `R` is the recipe's base class; every selector below is
// built from it by the three small builders that follow.
// ---------------------------------------------------------------------------

const R = proseRecipe.classNames.base;

// The island exclusion, in exactly one place. `:not()` takes the specificity of
// its most specific argument and `:where()` contributes none, so the whole
// exclusion is (0,0,0). It is scoped to the root class.
const EXCLUDE = `:not(:where(.${R} [data-prose-ignore], .${R} [data-prose-ignore] *))`;

/** The one typographic selector shape: `:where(.R) :where(target)` + exclusion + optional pseudo-element. */
function typographic(target: string, pseudoElement = ''): string {
  return `:where(.${R}) :where(${target})${EXCLUDE}${pseudoElement}`;
}

/** Emits one zero-specificity rule for `target`. */
function typo(target: string, style: GlobalStyleRule, pseudoElement = ''): void {
  globalStyle(typographic(target, pseudoElement), style);
}

/**
 * Emits a shared role object (or several, merged) for `target`, splitting its
 * pseudo-classes and `@media` blocks into `globalStyle`-safe rules. The pseudo
 * lands inside the `:where()`, for example `a[href]:hover`.
 */
function typoShared(target: string, style: StyleRule | readonly StyleRule[]): void {
  for (const [selector, rule] of splitStyleRule(style, (pseudo) =>
    typographic(`${target}${pseudo}`),
  )) {
    globalStyle(selector, rule);
  }
}

const HEADINGS = 'h1, h2, h3, h4, h5, h6';

// Body text. Only the margin is declared: the root already carries the font,
// size, line height and colour, and a paragraph inherits them.
typo('p', { margin: textBase.margin });

// Headings: size from the per-level variable, weight and leading from the same
// shared roles `Heading` uses. Colour inherits from the root, so no element rule sets one (the real-build test titled "Prose sets no color on running text: p, headings, lists, dd, dt and table cells inherit it (G-P12b)" pins this).
const headingRoles: Array<{
  level: 1 | 2 | 3 | 4 | 5 | 6;
  weight: StyleRule['fontWeight'];
  metrics: Pick<StyleRule, 'fontSize' | 'lineHeight' | 'letterSpacing'>;
  sizeVar: string;
}> = [
  { level: 1, weight: heading1.fontWeight, metrics: heading1Metrics, sizeVar: proseVars.h1FontSize },
  { level: 2, weight: heading2.fontWeight, metrics: heading2Metrics, sizeVar: proseVars.h2FontSize },
  { level: 3, weight: heading3.fontWeight, metrics: heading3Metrics, sizeVar: proseVars.h3FontSize },
  { level: 4, weight: heading4.fontWeight, metrics: heading4Metrics, sizeVar: proseVars.h4FontSize },
  { level: 5, weight: heading5.fontWeight, metrics: heading5Metrics, sizeVar: proseVars.h5FontSize },
  { level: 6, weight: heading6.fontWeight, metrics: heading6Metrics, sizeVar: proseVars.h6FontSize },
];
for (const { level, weight, metrics, sizeVar } of headingRoles) {
  typo(`h${level.toString()}`, {
    margin: 0,
    fontSize: sizeVar,
    fontWeight: weight,
    lineHeight: metrics.lineHeight,
    ...(metrics.letterSpacing === undefined ? {} : { letterSpacing: metrics.letterSpacing }),
  });
}

// Links: only `a[href]` (an anchor with no href is a placeholder, not a link).
// The shared `link` role plus the shared focus ring, hover and forced-colors
// blocks included, through `splitStyleRule`.
typoShared('a[href]', [link, focusRingStyle]);

typo('strong, b', { fontWeight: staticVars.font.weight.semibold });

typoShared('em', em);

// `<mark>` takes the shared role plus a copy of `Mark.css.ts`'s forced-colors
// block, so the highlight survives forced colours exactly as `Mark` does.
typoShared('mark', [
  mark,
  {
    '@media': {
      '(forced-colors: active)': {
        backgroundColor: 'Mark',
        color: 'MarkText',
      },
    },
  },
]);

// Inline code: the shared `inlineCode` role without `fontSize` and `lineHeight`
// (size inherits, as it does for `Code`), plus a transparent hairline border
// that forced-colors mode paints in a system colour. The border is declared as
// the three longhands `Code.css.ts` uses, so it takes up the same space in every
// mode and never shifts layout. `pre > code` is excluded by the `:not(pre) >`.
const inlineCodeRest = Object.fromEntries(
  Object.entries(inlineCode).filter(([key]) => key !== 'fontSize' && key !== 'lineHeight'),
) as StyleRule;
typoShared(':not(pre) > code', [
  inlineCodeRest,
  {
    borderWidth: staticVars.borderWidth.hairline,
    borderStyle: 'solid',
    borderColor: 'transparent',
  },
]);

// Code blocks: scroll horizontally rather than wrap (the consumer adds
// `tabindex="0"` so keyboard users can scroll it, documented), wrap in print.
// `pre > code` takes the block's font family explicitly: the text of a code
// block lives in the `code` child, and the browser stylesheet sets
// `code { font-family: monospace }` on that element itself, so without this the
// mono stack set on `pre` never reaches it (measured: `monospace`, not Geist Mono).
typo('pre', {
  margin: 0,
  padding: space['4'],
  backgroundColor: colorVars.bg.subtle,
  color: colorVars.fg.default,
  border: `${staticVars.borderWidth.hairline} solid ${colorVars.border.default}`,
  borderRadius: staticVars.radius.md,
  overflowX: 'auto',
  fontFamily: inlineCode.fontFamily as string,
  fontSize: inlineCode.fontSize as string,
  lineHeight: inlineCode.lineHeight as string,
  '@media': { print: { whiteSpace: 'pre-wrap' } },
});
typo('pre > code', { fontFamily: 'inherit' });

// Quotations: the shared `blockquote` role whole (margin 0, muted colour,
// logical inline-start rule and indent).
typoShared('blockquote', blockquote);

typo('figure', { margin: 0 });
typo('figcaption', { color: colorVars.fg.muted, fontSize: fontSize.sm });

// Lists. `list-style-type` is declared for `ul` at every level because a
// preflight resets it to `none`. For `ol` only an UNTYPED list is declared: an
// author `list-style-type` (even at zero specificity) overrides the browser's
// mapping of the presentational `type` attribute, so declaring `decimal` on every
// `ol` made `<ol type="A">` render as decimal. The mapping cannot be re-declared
// portably: `type` matches case-insensitively in HTML, so `[type=a]` cannot tell
// `a` from `A`, and the case-sensitive `s` flag is invalid in Chromium (inside
// `:where()` it is silently dropped; measured in Chromium 156). Measured
// outcome: with no list-style reset every list, typed or not, is right; under a
// reset (Tailwind preflight, normalize) an untyped `ol` is right and a typed one
// stays `none` because the presentational hint loses to the reset, so set
// `list-style-type` yourself on a typed `ol` there (documented).
typo('ul, ol', listRoot({ margin: 0, paddingInlineStart: proseVars.listIndent }));
typo('ul', listMarkerType('disc'));
typo('ul ul', listMarkerType('circle'));
typo('ul ul ul', listMarkerType('square'));
typo('ol:not([type])', listMarkerType('decimal'));
typo('li', listItem({ margin: 0 }));
typo('li', listMarker({ color: colorVars.fg.muted }), '::marker');

// Description lists.
typo('dl', descriptionList({ margin: 0 }));
typo('dt', descriptionTerm({ fontWeight: staticVars.font.weight.semibold }));
typo('dd', descriptionDetails({ margin: 0, paddingInlineStart: proseVars.listIndent }));

typo('hr', {
  border: 0,
  borderBlockStart: `${staticVars.borderWidth.hairline} solid ${colorVars.border.default}`,
  blockSize: 0,
  color: 'inherit',
  margin: 0,
});

// Media. `display: inline-block` removes the inline baseline gap preflights
// otherwise remove with `display: block`; inside a figure they are blocks.
typo('img, video', {
  maxInlineSize: '100%',
  blockSize: 'auto',
  display: 'inline-block',
  verticalAlign: 'middle',
});
typo('figure > :where(img, video)', { display: 'block' });

typo('small', { fontSize: 'smaller' });
typo('sub, sup', {
  fontSize: 'smaller',
  lineHeight: 0,
  position: 'relative',
  verticalAlign: 'baseline',
});
typo('sup', { insetBlockStart: '-0.5em' });
typo('sub', { insetBlockEnd: '-0.25em' });

typo(
  'kbd',
  kbdRule({
    fontFamily: staticVars.font.family.mono,
    paddingInline: space['1'],
    border: `${staticVars.borderWidth.hairline} solid ${colorVars.border.default}`,
    borderBlockEndWidth: staticVars.borderWidth.thin,
    borderRadius: staticVars.radius.sm,
    backgroundColor: colorVars.bg.subtle,
    color: colorVars.fg.default,
  }),
);

// Tables, minimal: collapsed borders, a bottom rule under every cell, no zebra
// and no overflow or display on the table itself.
typo('table', tableRoot({ borderCollapse: 'collapse', inlineSize: '100%' }));
typo(
  'th, td',
  tableCell({
    paddingBlock: space['2'],
    paddingInline: space['3'],
    borderBlockEnd: `${staticVars.borderWidth.hairline} solid ${colorVars.border.default}`,
    textAlign: 'start',
    verticalAlign: 'top',
  }),
);
typo('th', tableHeaderCell({ fontWeight: staticVars.font.weight.semibold }));
typo(
  'caption',
  tableCaption({
    color: colorVars.fg.muted,
    fontSize: fontSize.sm,
    captionSide: 'bottom',
    textAlign: 'start',
    paddingBlockStart: space['2'],
  }),
);

// ---------------------------------------------------------------------------
// Rhythm inside containers: zero specificity, and AFTER the margin resets above
// so that, at equal specificity, source order lets them win.
// ---------------------------------------------------------------------------

typo('li + li', { marginBlockStart: space['2'] });
globalStyle(`:where(.${R}) :where(li, blockquote, dd) > :where(* + *)${EXCLUDE}`, {
  marginBlockStart: proseVars.flowSpace,
});
// Nested lists sit closer to their item than a paragraph would. After the rule
// above, so it wins at equal specificity.
typo('li > :where(ul, ol)', { marginBlockStart: space['2'] });
typo('dd + dt', { marginBlockStart: space['2'] });
typo('figure > * + figcaption', { marginBlockStart: space['2'] });
typo('figcaption + *', { marginBlockStart: space['2'] });

// ---------------------------------------------------------------------------
// Rhythm between the root's direct children: the doubled class (0,2,0) and
// (0,2,1), child combinator only, `margin-block` only. Source order matters
// among these five: each later rule overrides the earlier at equal specificity.
// ---------------------------------------------------------------------------

const RR = `.${R}.${R}`;

globalStyle(`${RR} > *`, { marginBlock: 0 });
globalStyle(`${RR} > * + *`, { marginBlockStart: proseVars.flowSpace });
globalStyle(`${RR} > * + :is(${HEADINGS})`, { marginBlockStart: proseVars.headingSpace });
// After the rule above: a heading directly after a heading takes the small gap.
globalStyle(`${RR} > :is(${HEADINGS}) + *`, { marginBlockStart: proseVars.headingGap });
globalStyle(`${RR} > * + hr, ${RR} > hr + *`, { marginBlockStart: proseVars.headingSpace });
