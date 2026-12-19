import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, fallbackVar, globalStyle, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { surfaceRule, surfaceVariants } from '../styles/surface';
import { heading3Metrics } from '../styles/typography.css';

/**
 * Component-tier CSS variable contract for `Card`: eight variables, `bg`,
 * `borderColor` and `shadow` (the surface, owned by the shared `../styles/surface`
 * factories), `radius`, `padding` (the inline and block inset of every part), `gap`
 * (between the parts), `titleSize` and `footerBg` (the band behind the footer).
 * There is no `colorScheme`.
 *
 * Same `createGlobalThemeContract` (NOT `createThemeContract`) reasoning as every
 * other component: `createThemeContract` would append a hash to the variable names.
 *
 * Root SEEDS every variable and reads each through `fallbackVar(var, <the same
 * default>)`; the parts read through `fallbackVar` with the same defaults, so a part
 * used outside a Root keeps the default look. The `variant`, `size` and `radius` axes
 * only reassign variables; they never declare a property.
 *
 * Shape: the Root is a flex column with a hairline border box that is always present
 * (a variant switch never shifts layout, and forced colours always has an edge to
 * paint). The Footer is a band: a subtle fill with a hairline above it, bleeding to
 * the Root edges through a negative end margin and carrying the Root radius on its
 * lower corners. The Title is a tight, semibold heading (the same metrics as the
 * Prose h3), and the Description is muted.
 *
 * `interactive` (the `data-interactive` attribute on the Root): the Root is positioned
 * and floored at `--panux-target-min`; the link or button inside the Title gets a
 * `::after` overlay (`inset: 0`, inherited radius) so the whole Card is one hit area;
 * other controls inside the Card get `position: relative` and a `z-index`, which
 * lifts them above the overlay; the focus ring is drawn on the Root through
 * `:has()` on the focus-visible Title link or button (never a Body or Footer control,
 * which draws its own ring), with an `@supports not selector(:has(*))` fallback that draws
 * it on the overlay itself. Under forced colours the border becomes `CanvasText`, the
 * shadow is dropped and the ring is `Highlight`. The hover treatment is a stronger
 * border and a Title underline; the border transition is dropped under
 * `prefers-reduced-motion` (the colour change itself stays).
 *
 * Everything is logical, so the layout flips with the text direction.
 *
 * The public unions are hand-declared in `Card.tsx`, not derived via `RecipeVariants`,
 * which breaks `react-docgen-typescript`'s prop extraction.
 */
const CARD_VAR_NAMES = {
  bg: 'panux-card-bg',
  borderColor: 'panux-card-border-color',
  shadow: 'panux-card-shadow',
  radius: 'panux-card-radius',
  padding: 'panux-card-padding',
  gap: 'panux-card-gap',
  titleSize: 'panux-card-title-size',
  footerBg: 'panux-card-footer-bg',
} as const;

export const cardVars = createGlobalThemeContract(CARD_VAR_NAMES);

/** The seeded defaults, one place: Root seeds them and every part reads them back as fallbacks. */
export const cardSeeds = {
  bg: colorVars.bg.canvas,
  borderColor: colorVars.border.default,
  shadow: 'none',
  radius: staticVars.radius.lg,
  padding: staticVars.space['4'],
  gap: staticVars.space['3'],
  titleSize: staticVars.font.size.lg,
  footerBg: colorVars.bg.subtle,
} as const;

/**
 * Recipe defaults, declared once and exported so the component never repeats them as
 * prop defaults. `interactive` has no default: absent means a static Card.
 */
export const CARD_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  radius: 'lg',
} as const;

const read = {
  radius: fallbackVar(cardVars.radius, cardSeeds.radius),
  padding: fallbackVar(cardVars.padding, cardSeeds.padding),
  gap: fallbackVar(cardVars.gap, cardSeeds.gap),
  titleSize: fallbackVar(cardVars.titleSize, cardSeeds.titleSize),
  footerBg: fallbackVar(cardVars.footerBg, cardSeeds.footerBg),
};

const surface = {
  bg: cardVars.bg,
  borderColor: cardVars.borderColor,
  shadow: cardVars.shadow,
};

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

const headerBase = style({
  display: 'flex',
  flexDirection: 'column',
  gap: staticVars.space['1'],
  minInlineSize: 0,
  paddingInline: read.padding,
});

export const cardHeaderRecipe = recipe({ base: [headerBase] });

// The same metrics as the Prose h3 (font weight, line height and letter spacing), so a
// Title inside a Prose reads like a heading of the surrounding page; the size comes from
// the Card's own `titleSize` variable. It declares every property Prose declares for
// `h1` to `h6` (the G-P11 cascade-subset pairing).
const titleBase = style({
  margin: 0,
  fontSize: read.titleSize,
  fontWeight: staticVars.font.weight.semibold,
  lineHeight: heading3Metrics.lineHeight,
  letterSpacing: heading3Metrics.letterSpacing,
  color: colorVars.fg.default,
  minInlineSize: 0,
  overflowWrap: 'anywhere',
});

export const cardTitleRecipe = recipe({ base: [titleBase] });

const descriptionBase = style({
  margin: 0,
  color: colorVars.fg.muted,
  fontSize: staticVars.font.size.sm,
  lineHeight: staticVars.font.lineHeight.normal,
  minInlineSize: 0,
});

export const cardDescriptionRecipe = recipe({ base: [descriptionBase] });

const bodyBase = style({
  minInlineSize: 0,
  paddingInline: read.padding,
});

export const cardBodyRecipe = recipe({ base: [bodyBase] });

// The Footer band bleeds through the Root's end padding and carries the Root radius on
// its lower corners (the radius minus the hairline border, so the curve is concentric).
const footerBase = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: staticVars.space['2'],
  minInlineSize: 0,
  paddingInline: read.padding,
  paddingBlock: `calc(${read.padding} * 0.75)`,
  marginBlockStart: 'auto',
  marginBlockEnd: `calc(${read.padding} * -1)`,
  backgroundColor: read.footerBg,
  borderBlockStart: `${staticVars.borderWidth.hairline} solid ${colorVars.border.subtle}`,
  borderEndStartRadius: `calc(${read.radius} - ${staticVars.borderWidth.hairline})`,
  borderEndEndRadius: `calc(${read.radius} - ${staticVars.borderWidth.hairline})`,
  '@media': {
    '(forced-colors: active)': { borderBlockStartColor: 'CanvasText' },
  },
});

export const cardFooterRecipe = recipe({ base: [footerBase] });

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

const rootBase = style([
  surfaceRule(surface),
  {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: read.gap,
    minInlineSize: 0,
    paddingBlock: read.padding,
    borderRadius: read.radius,
    color: colorVars.fg.default,
    vars: {
      [cardVars.radius]: cardSeeds.radius,
      [cardVars.padding]: cardSeeds.padding,
      [cardVars.gap]: cardSeeds.gap,
      [cardVars.titleSize]: cardSeeds.titleSize,
      [cardVars.footerBg]: cardSeeds.footerBg,
    },
  },
]);

// Interactive: the Root is the positioning context of the overlay and claims the
// pointer-target floor; the transition lives here and is dropped under reduced motion.
const interactiveRoot = `${rootBase}[data-interactive]`;
globalStyle(interactiveRoot, {
  position: 'relative',
  minBlockSize: staticVars.target.min,
  transition: `border-color ${staticVars.duration.fast} ${staticVars.easing.standard}`,
  '@media': { '(prefers-reduced-motion: reduce)': { transition: 'none' } },
});
globalStyle(`${interactiveRoot}:hover`, {
  vars: { [cardVars.borderColor]: colorVars.border.control },
});

// The stretched link: the link or button inside the Title paints an overlay over the Root.
globalStyle(
  `${interactiveRoot} ${titleBase} a::after, ${interactiveRoot} ${titleBase} button::after`,
  {
    content: '""',
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
  },
);
globalStyle(`${interactiveRoot}:hover ${titleBase} :is(a, button)`, {
  textDecorationLine: 'underline',
});

// Other interactive descendants sit above the overlay, so they stay independently
// clickable and focusable.
globalStyle(
  [
    `${interactiveRoot} button`,
    `${interactiveRoot} input`,
    `${interactiveRoot} select`,
    `${interactiveRoot} textarea`,
    `${interactiveRoot} [tabindex]`,
    `${interactiveRoot} ${bodyBase} a`,
    `${interactiveRoot} ${descriptionBase} a`,
    `${interactiveRoot} ${footerBase} a`,
  ].join(', '),
  { position: 'relative', zIndex: 1 },
);
// The Title's own link or button is the overlay anchor: it must stay un-positioned, so
// the overlay measures against the Root (this wins over the lift above by specificity).
globalStyle(`${interactiveRoot} ${titleBase} :is(a, button)`, {
  position: 'static',
  zIndex: 'auto',
});

// The ring is drawn on the whole Root, not on the small link.
const ring = `${staticVars.focusRing.width} solid ${colorVars.focusRing}`;
// Only the stretched Title control raises it: a control in the Body or Footer draws its own
// ring, so the Root ring never doubles up behind it. One rule per element, no `:is()`.
for (const control of ['a', 'button']) {
  globalStyle(`${interactiveRoot}:has(${titleBase} ${control}:focus-visible)`, {
    outline: ring,
    outlineOffset: staticVars.focusRing.offset,
    '@media': { '(forced-colors: active)': { outlineColor: 'Highlight' } },
  });
}
globalStyle(`${interactiveRoot} ${titleBase} :is(a, button):focus-visible`, {
  outline: 'none',
});
// Without :has() support the ring falls back to the overlay itself (the whole Root), for
// a Title link and a Title button alike.
for (const control of ['a', 'button']) {
  globalStyle(`${interactiveRoot} ${titleBase} ${control}:focus-visible::after`, {
    '@supports': {
      'not selector(:has(*))': {
        outline: ring,
        outlineOffset: staticVars.focusRing.offset,
      },
    },
  });
}

export const cardRootRecipe = recipe({
  base: [rootBase],
  variants: {
    variant: {
      ...surfaceVariants(surface),
      // The shared subtle surface already is `bg.subtle`, so the footer band (also
      // `bg.subtle`) would vanish; on `subtle` it steps one token darker.
      subtle: {
        vars: {
          ...surfaceVariants(surface).subtle.vars,
          [cardVars.footerBg]: colorVars.bg.overlay,
        },
      },
    },
    size: {
      sm: {
        vars: {
          [cardVars.padding]: staticVars.space['3'],
          [cardVars.gap]: staticVars.space['2'],
          [cardVars.titleSize]: staticVars.font.size.md,
        },
      },
      md: {
        vars: {
          [cardVars.padding]: staticVars.space['4'],
          [cardVars.gap]: staticVars.space['3'],
          [cardVars.titleSize]: staticVars.font.size.lg,
        },
      },
      lg: {
        vars: {
          [cardVars.padding]: staticVars.space['6'],
          [cardVars.gap]: staticVars.space['4'],
          [cardVars.titleSize]: staticVars.font.size.xl,
        },
      },
    },
    radius: {
      none: { vars: { [cardVars.radius]: staticVars.radius.none } },
      sm: { vars: { [cardVars.radius]: staticVars.radius.sm } },
      md: { vars: { [cardVars.radius]: staticVars.radius.md } },
      lg: { vars: { [cardVars.radius]: staticVars.radius.lg } },
      full: { vars: { [cardVars.radius]: staticVars.radius.full } },
    },
  },
  defaultVariants: CARD_DEFAULTS,
});
