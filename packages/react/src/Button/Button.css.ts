import { colorVars, staticVars } from '@panux-ui/tokens';
import {
  createGlobalThemeContract,
  globalStyle,
  keyframes,
  style,
  styleVariants,
} from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { focusRingStyle } from '../styles/focusRing.css';

/**
 * Component-tier CSS variable contract for `Button`: the eleven values a
 * consumer can override per instance (`style`, a class, or a wrapper). Same
 * `createGlobalThemeContract` (not `createThemeContract`) reasoning as `Link`
 * and the Typography components: the contract returns `var(--<name>)` for
 * exactly the literal written, so the documented names stay hash-free.
 *
 * Every default below reads a SEMANTIC token (`colorVars`/`staticVars`),
 * never a primitive, so a theme change moves the button with no edit here.
 */
const BUTTON_VAR_NAMES = {
  bg: 'panux-button-bg',
  bgHover: 'panux-button-bg-hover',
  fg: 'panux-button-fg',
  borderColor: 'panux-button-border-color',
  radius: 'panux-button-radius',
  height: 'panux-button-height',
  paddingInline: 'panux-button-padding-inline',
  gap: 'panux-button-gap',
  fontSize: 'panux-button-font-size',
  fontWeight: 'panux-button-font-weight',
  iconSize: 'panux-button-icon-size',
} as const;

export const buttonVars = createGlobalThemeContract(BUTTON_VAR_NAMES);

const spin = keyframes({ to: { transform: 'rotate(360deg)' } });

/**
 * The root class, a plain `style()` (not an inline `base` object) because the
 * icon rule below has to name it: a vanilla-extract `selectors` key must end
 * in `&`, so a descendant rule needs `globalStyle` and a class name to anchor to.
 *
 * Hit area (react-patterns.md, Buttons): the visual box IS the hit area. It is
 * `block-size: var(--panux-button-height)` with `min-block-size:
 * var(--panux-target-min)` as a floor, so an invalid `--panux-density` that
 * voids the height still leaves a 24px (44px on a coarse pointer) target. The
 * border is a transparent hairline on every variant so a button keeps an edge
 * under forced colors, where an author background is discarded.
 *
 * Logical properties only (`padding-inline`, `min-block-size`, `inline-size`),
 * so `dir="rtl"` needs no rule of its own.
 */
const root = style([
  focusRingStyle,
  {
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: buttonVars.gap,
    blockSize: buttonVars.height,
    minBlockSize: staticVars.target.min,
    paddingInline: buttonVars.paddingInline,
    margin: 0,
    fontFamily: staticVars.font.family.ui,
    fontSize: buttonVars.fontSize,
    fontWeight: buttonVars.fontWeight,
    lineHeight: staticVars.font.lineHeight.tight,
    textAlign: 'center',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    cursor: 'pointer',
    appearance: 'none',
    color: buttonVars.fg,
    backgroundColor: buttonVars.bg,
    borderStyle: 'solid',
    borderWidth: staticVars.borderWidth.hairline,
    borderColor: buttonVars.borderColor,
    borderRadius: buttonVars.radius,
    vars: {
      [buttonVars.bg]: colorVars.accent.solid,
      [buttonVars.bgHover]: colorVars.accent.solid,
      [buttonVars.fg]: colorVars.fg.onAccent,
      [buttonVars.borderColor]: 'transparent',
      [buttonVars.radius]: staticVars.radius.md,
      [buttonVars.height]: staticVars.control.height.md,
      [buttonVars.paddingInline]: staticVars.space['4'],
      [buttonVars.gap]: staticVars.space['2'],
      [buttonVars.fontSize]: staticVars.font.size.md,
      [buttonVars.fontWeight]: staticVars.font.weight.medium,
      [buttonVars.iconSize]: staticVars.font.size.lg,
    },
    ':hover': {
      backgroundColor: buttonVars.bgHover,
    },
    selectors: {
      // While pending the pointer says "working"; the click is already inert.
      '&[data-state="pending"]': {
        cursor: 'progress',
      },
      // Disabled: the text fades to muted and there is no hover change. Solid
      // and subtle also take a quiet neutral surface; outline and ghost stay
      // transparent (their variant rules below). The native `disabled`
      // attribute and an `asChild` link both carry `data-disabled`, so one
      // selector covers both. It reassigns the VARS (specificity 0,2,0 beats
      // the compound variant classes at 0,1,0), so the base `:hover` above
      // reads the same fill and nothing moves.
      '&[data-disabled]': {
        cursor: 'not-allowed',
        vars: {
          [buttonVars.bg]: colorVars.neutral.bg,
          [buttonVars.bgHover]: colorVars.neutral.bg,
          [buttonVars.fg]: colorVars.fg.muted,
          [buttonVars.borderColor]: 'transparent',
        },
      },
    },
    '@media': {
      '(forced-colors: active)': {
        // A transparent border is forced to a system color, but name it so the
        // edge is certain on every variant.
        borderColor: 'ButtonText',
        selectors: {
          '&:hover:not([data-disabled])': { borderColor: 'Highlight' },
          '&[data-disabled]': { color: 'GrayText', borderColor: 'GrayText' },
        },
      },
    },
  },
]);

// Icons are plain children: sized by the component token, never shrunk by the
// flex row. `:where(svg)` adds no specificity of its own, so the rule is
// (0,1,0) from the root class: a consumer's own class on the svg wins the
// tie by coming later, and a one-class override of the icon var still works.
globalStyle(`${root} :where(svg)`, {
  inlineSize: buttonVars.iconSize,
  blockSize: buttonVars.iconSize,
  flexShrink: 0,
});

// Contrast theme only: the theme maps `fg.muted` to `fg.default`, so a disabled
// button's faded text is no longer a cue. A non-colour cue replaces it: every
// disabled variant gets a visible DASHED edge in `fg.default` (outline's
// border var, a transparent hairline on solid/subtle/ghost, is overridden
// here). The mode is `data-theme="contrast"` on the theme root or any ancestor;
// `:where()` keeps that ancestor at zero specificity, and the doubled root class
// (0,3,0) beats every variant's own disabled var assignment (0,2,0) in any sheet
// order. Light and dark are untouched (their muted text is the cue). Forced
// colors keep the `GrayText` border, only the style is dashed. The hairline
// width is unchanged so the box does not move. Contrast of `fg.default` against
// the three surfaces a button sits on is gated in
// packages/tokens/src/primitives/colors.buttons.test.ts.
globalStyle(`:where([data-theme='contrast']) ${root}${root}[data-disabled]`, {
  borderStyle: 'dashed',
  vars: { [buttonVars.borderColor]: colorVars.fg.default },
});

type Scheme = 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
type Variant = 'solid' | 'subtle' | 'outline' | 'ghost';

/**
 * Per colorScheme tokens. Neutral has no hue to carry text or an outline, so
 * its outline/ghost text is `fg.default` and its outline border is `fg.muted`
 * (the 4.5:1 pairing gated in packages/tokens/src/primitives/colors.buttons.test.ts).
 */
const schemes: Record<
  Scheme,
  { bg: string; bgHover: string; solid: string; on: string; text: string; border: string }
> = {
  accent: {
    bg: colorVars.accent.bg,
    bgHover: colorVars.accent.bgHover,
    solid: colorVars.accent.solid,
    on: colorVars.fg.onAccent,
    text: colorVars.accent.text,
    border: colorVars.accent.solid,
  },
  neutral: {
    bg: colorVars.neutral.bg,
    bgHover: colorVars.neutral.bgHover,
    solid: colorVars.neutral.solid,
    on: colorVars.fg.onNeutral,
    text: colorVars.fg.default,
    border: colorVars.fg.muted,
  },
  danger: {
    bg: colorVars.danger.bg,
    bgHover: colorVars.danger.bgHover,
    solid: colorVars.danger.solid,
    on: colorVars.fg.onDanger,
    text: colorVars.danger.text,
    border: colorVars.danger.solid,
  },
  success: {
    bg: colorVars.success.bg,
    bgHover: colorVars.success.bgHover,
    solid: colorVars.success.solid,
    on: colorVars.fg.onSuccess,
    text: colorVars.success.text,
    border: colorVars.success.solid,
  },
  warning: {
    bg: colorVars.warning.bg,
    bgHover: colorVars.warning.bgHover,
    solid: colorVars.warning.solid,
    on: colorVars.fg.onWarning,
    text: colorVars.warning.text,
    border: colorVars.warning.solid,
  },
};

function colors(variant: Variant, s: (typeof schemes)[Scheme]) {
  switch (variant) {
    case 'solid':
      // Hover keeps the same fill (the warning and neutral solidHover tokens
      // fail 4.5:1 against their text); the variant step adds an inset ring.
      return { bg: s.solid, bgHover: s.solid, fg: s.on, borderColor: 'transparent' };
    case 'subtle':
      return { bg: s.bg, bgHover: s.bgHover, fg: colorVars.fg.default, borderColor: 'transparent' };
    case 'outline':
      return { bg: 'transparent', bgHover: s.bg, fg: s.text, borderColor: s.border };
    case 'ghost':
      return { bg: 'transparent', bgHover: s.bg, fg: s.text, borderColor: 'transparent' };
  }
}

const variantNames: Variant[] = ['solid', 'subtle', 'outline', 'ghost'];
const schemeNames = Object.keys(schemes) as Scheme[];

export const buttonRecipe = recipe(
  {
    base: root,
    variants: {
      variant: {
        solid: {
          selectors: {
            // A same-fill hover has no visible change on its own: an inset
            // hairline in the text color marks it, with no new color pairing.
            '&:hover:not([data-disabled])': {
              boxShadow: `inset 0 0 0 ${staticVars.borderWidth.hairline} ${buttonVars.fg}`,
            },
          },
        },
        subtle: {},
        // Disabled outline and ghost stay transparent: only the text fades (the
        // base disabled rule's muted text) and there is no hover fill. These come
        // after the base disabled rule (same specificity, later in the sheet).
        outline: {
          selectors: {
            '&[data-disabled]': {
              vars: {
                [buttonVars.bg]: 'transparent',
                [buttonVars.bgHover]: 'transparent',
                [buttonVars.borderColor]: colorVars.border.default,
              },
            },
          },
        },
        ghost: {
          selectors: {
            '&[data-disabled]': {
              vars: { [buttonVars.bg]: 'transparent', [buttonVars.bgHover]: 'transparent' },
            },
          },
        },
      },
      size: {
        sm: {
          vars: {
            [buttonVars.height]: staticVars.control.height.sm,
            [buttonVars.paddingInline]: staticVars.space['3'],
            [buttonVars.gap]: staticVars.space['2'],
            [buttonVars.fontSize]: staticVars.font.size.sm,
            [buttonVars.iconSize]: staticVars.font.size.md,
          },
        },
        md: {
          vars: {
            [buttonVars.height]: staticVars.control.height.md,
            [buttonVars.paddingInline]: staticVars.space['4'],
            [buttonVars.gap]: staticVars.space['2'],
            [buttonVars.fontSize]: staticVars.font.size.md,
            [buttonVars.iconSize]: staticVars.font.size.lg,
          },
        },
        lg: {
          vars: {
            [buttonVars.height]: staticVars.control.height.lg,
            [buttonVars.paddingInline]: staticVars.space['6'],
            [buttonVars.gap]: staticVars.space['3'],
            [buttonVars.fontSize]: staticVars.font.size.lg,
            [buttonVars.iconSize]: staticVars.font.size.xl,
          },
        },
      },
      // Colors are assigned by the compound variants below (variant x scheme).
      // The axis itself carries no declaration; it exists so each value gets a
      // class and `defaultVariants` can name `accent`.
      colorScheme: {
        accent: {},
        neutral: {},
        danger: {},
        success: {},
        warning: {},
      },
      radius: {
        none: { vars: { [buttonVars.radius]: staticVars.radius.none } },
        sm: { vars: { [buttonVars.radius]: staticVars.radius.sm } },
        md: { vars: { [buttonVars.radius]: staticVars.radius.md } },
        lg: { vars: { [buttonVars.radius]: staticVars.radius.lg } },
        full: { vars: { [buttonVars.radius]: staticVars.radius.full } },
      },
    },
    compoundVariants: variantNames.flatMap((variant) =>
      schemeNames.map((colorScheme) => {
        const c = colors(variant, schemes[colorScheme]);
        return {
          variants: { variant, colorScheme },
          style: {
            vars: {
              [buttonVars.bg]: c.bg,
              [buttonVars.bgHover]: c.bgHover,
              [buttonVars.fg]: c.fg,
              [buttonVars.borderColor]: c.borderColor,
            },
          },
        };
      }),
    ),
    defaultVariants: {
      variant: 'solid',
      size: 'md',
      colorScheme: 'accent',
      radius: 'md',
    },
  },
  // A debug id: without one the compound-variant class names are generated as
  // `undefined_...`. Class names are not API.
  'button',
);

// -- Lifecycle layers (rendered by Button.tsx on the lifecycle path only) ----
//
// The content is a one-cell grid: the label layer (the children) and one
// status layer per state share cell 1/1, so the box is as wide as the widest
// layer and never changes size when the state changes. Inactive layers use
// `visibility: hidden` (they keep their width). The label layer is faded with
// `opacity: 0`, NOT `visibility`, so it stays in the accessibility tree and the
// accessible name never changes. State is read from the button's own
// `data-state`, never from a class name.

export const buttonStack = style({
  display: 'inline-grid',
  alignItems: 'center',
  justifyItems: 'center',
});

const layer = style({
  gridArea: '1 / 1',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: buttonVars.gap,
});

const STATES = ['pending', 'success', 'error'] as const;

export const buttonLabel = style([
  layer,
  {
    selectors: Object.fromEntries(
      STATES.map((state) => [`[data-state="${state}"] > * > &`, { opacity: 0 }]),
    ),
  },
]);

export const buttonStatus = styleVariants(
  { pending: 'pending', success: 'success', error: 'error' } as const,
  (state) => [
    layer,
    {
      visibility: 'hidden',
      selectors: { [`[data-state="${state}"] > * > &`]: { visibility: 'visible' } },
    },
  ],
);

// A CSS-drawn ring in `currentColor` (so it follows the variant, disabled and
// forced-colors text color). The period is a literal, not `staticVars.duration`:
// that token collapses to 0.01ms under reduced motion, which would turn an
// infinite animation into a flicker. Reduced motion stops the spin and leaves
// the static open ring.
export const buttonRing = style({
  boxSizing: 'border-box',
  inlineSize: buttonVars.iconSize,
  blockSize: buttonVars.iconSize,
  flexShrink: 0,
  borderStyle: 'solid',
  borderWidth: staticVars.borderWidth.thin,
  borderColor: 'currentColor',
  borderInlineEndColor: 'transparent',
  borderRadius: '50%',
  animation: `${spin} 0.8s linear infinite`,
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      animation: 'none',
    },
  },
});

// No exported `ButtonVariants = RecipeVariants<typeof buttonRecipe>`: every
// RecipeVariants-derived shape breaks react-docgen-typescript's prop-table
// extraction, so `Button.tsx` hand-declares its unions and `Button.css.test.ts`
// pins them to the recipe keys.
