import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import {
  controlScheme,
  controlSchemeTint,
  controlSizeVars,
  controlStyle,
  controlVariant,
  type ControlScheme,
} from '../styles/control';

/**
 * Component-tier CSS variable contract for `NumberInput`: the eleven values a consumer can
 * override per instance. `Input`'s nine (read by the visible input, the control box) plus the two
 * the steppers read, `stepper-size` and `stepper-color`. Same `createGlobalThemeContract`
 * reasoning as `Input`: the contract returns `var(--<name>)` for exactly the literal written, so
 * the documented names stay hash-free.
 *
 * The two stepper variables are declared on the ROOT (the steppers are siblings of the input, so
 * they cannot read a variable the input declares) and inherited by the input, which reserves room
 * for them. Set them on the Root (`className`, `style` or a rule on it), not on the input.
 */
const NUMBER_INPUT_VAR_NAMES = {
  bg: 'panux-number-input-bg',
  fg: 'panux-number-input-fg',
  placeholder: 'panux-number-input-placeholder',
  borderColor: 'panux-number-input-border-color',
  radius: 'panux-number-input-radius',
  height: 'panux-number-input-height',
  paddingInline: 'panux-number-input-padding-inline',
  fontSize: 'panux-number-input-font-size',
  accent: 'panux-number-input-accent',
  stepperSize: 'panux-number-input-stepper-size',
  stepperColor: 'panux-number-input-stepper-color',
} as const;

export const numberInputVars = createGlobalThemeContract(NUMBER_INPUT_VAR_NAMES);

/**
 * The single source of the default axis values: `defaultVariants` below reads it and so does
 * `NumberInput.tsx` (the internal `data-panux-control` hook names the resolved values), so the
 * two can never drift.
 */
export const NUMBER_INPUT_DEFAULTS = {
  variant: 'outline',
  size: 'md',
  radius: 'md',
  colorScheme: 'accent',
} as const;

const { hairline } = staticVars.borderWidth;
const invalidExtra = `(${staticVars.borderWidth.thin} - ${hairline})`;

/** The width of one stepper: the size variable, never under the target floor. */
const stepperWidth = `max(${numberInputVars.stepperSize}, ${staticVars.target.min})`;

/**
 * The Root: the positioning context of the two steppers and the scope of the stepper variables.
 * It paints nothing itself (the box is the input, as in `Input`). The stepper size follows the
 * control height of the size axis, which is set on the INPUT, so the Root reads the input's own
 * placement hook with `:has`: `md` is the default and `sm` and `lg` replace it. A consumer value
 * on the Root (inline style or a class later in the cascade) still wins.
 */
export const numberInputRoot = style({
  position: 'relative',
  display: 'block',
  // The steppers fill the Root, so the Root must be exactly as tall as the input. A parent that stretches its
  // children (a grid or a row flex, as when a sibling cell grows) must not stretch it: an explicit height that
  // is not `auto` switches the cross-axis stretch off, and `fit-content` is the input's own height.
  blockSize: 'fit-content',
  boxSizing: 'border-box',
  minInlineSize: 0,
  vars: {
    [numberInputVars.stepperSize]: staticVars.control.height.md,
    [numberInputVars.stepperColor]: colorVars.fg.default,
  },
  selectors: {
    '&:has([data-panux-control~=sm])': {
      vars: { [numberInputVars.stepperSize]: staticVars.control.height.sm },
    },
    '&:has([data-panux-control~=lg])': {
      vars: { [numberInputVars.stepperSize]: staticVars.control.height.lg },
    },
  },
  '@media': {
    '(forced-colors: active)': {
      vars: { [numberInputVars.stepperColor]: 'ButtonText' },
      selectors: {
        '&[data-disabled]': { vars: { [numberInputVars.stepperColor]: 'GrayText' } },
      },
    },
  },
});

/**
 * The input: the shared control box (`controlStyle`: the ring, hover, invalid, disabled and
 * read-only states, the hit area floor `min-block-size: var(--panux-target-min)`, the forced-colors
 * edge and the coarse-pointer text size) with the inline-end padding widened to hold both steppers
 * (two stepper widths, so `[ value | - | + ]` never runs under them).
 *
 * The shared invalid rule shrinks `padding-inline` by the edge growth at (0,2,0), which would
 * reset the end padding, so it is repeated here with the stepper room added back. Under a coarse
 * pointer the stepper width can grow to the 44px target floor above the control height, so the
 * reservation is repeated with the floor applied; the steppers use the same `max()`.
 */
const input = style([
  ...controlStyle(numberInputVars),
  {
    // A block, not the default inline-block: an inline-block input sits on its line's baseline and leaves a
    // descender gap under it inside the Root, which made the Root (and so the steppers, which fill it) taller
    // than the input's border box.
    display: 'block',
    textOverflow: 'ellipsis',
    // The value is a number: tabular figures keep the digits from jittering while it steps.
    fontVariantNumeric: 'tabular-nums',
    paddingInlineEnd: `calc(${numberInputVars.stepperSize} * 2)`,
    selectors: {
      '&[data-invalid]': {
        paddingInlineEnd: `calc(${numberInputVars.stepperSize} * 2 - ${invalidExtra})`,
      },
    },
    '@media': {
      '(pointer: coarse)': {
        paddingInlineEnd: `calc(${stepperWidth} * 2)`,
        selectors: {
          '&[data-invalid]': {
            paddingInlineEnd: `calc(${stepperWidth} * 2 - ${invalidExtra})`,
          },
        },
      },
    },
  },
]);

/**
 * ORDER MATTERS, as for `Input`: the shared base seeds every variable at one class (0,1,0); each
 * axis step below reassigns the variables it owns at the same specificity, so it must come AFTER
 * `input` in the stylesheet: variant (fill), then size (height, padding, font size), then radius,
 * then colorScheme (the accent variable). The subtle tint of a scheme is a compound variant
 * (subtle x scheme), emitted after every axis. `NumberInput.css.test.ts` pins that order.
 */
const SCHEMES = [
  'accent',
  'neutral',
  'danger',
  'success',
  'warning',
] as const satisfies readonly ControlScheme[];
export const numberInputRecipe = recipe(
  {
    base: input,
    variants: {
      variant: {
        outline: controlVariant(numberInputVars, 'outline'),
        subtle: controlVariant(numberInputVars, 'subtle'),
      },
      size: {
        sm: controlSizeVars(numberInputVars, 'sm'),
        md: controlSizeVars(numberInputVars, 'md'),
        lg: controlSizeVars(numberInputVars, 'lg'),
      },
      radius: {
        none: { vars: { [numberInputVars.radius]: staticVars.radius.none } },
        sm: { vars: { [numberInputVars.radius]: staticVars.radius.sm } },
        md: { vars: { [numberInputVars.radius]: staticVars.radius.md } },
        lg: { vars: { [numberInputVars.radius]: staticVars.radius.lg } },
        full: { vars: { [numberInputVars.radius]: staticVars.radius.full } },
      },
      // The accent variable (focus ring and hover edge), one value per scheme.
      colorScheme: {
        accent: controlScheme(numberInputVars, 'accent'),
        neutral: controlScheme(numberInputVars, 'neutral'),
        danger: controlScheme(numberInputVars, 'danger'),
        success: controlScheme(numberInputVars, 'success'),
        warning: controlScheme(numberInputVars, 'warning'),
      },
    },
    // The scheme tint applies to the subtle variant only; the disabled fill
    // (controlVariant, 0,2,0) still beats it.
    compoundVariants: SCHEMES.map((colorScheme) => ({
      variants: { variant: 'subtle' as const, colorScheme },
      style: controlSchemeTint(numberInputVars, colorScheme),
    })),
    defaultVariants: NUMBER_INPUT_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'number-input',
);

/**
 * A stepper button: absolutely placed in the Root's inline-end padding band, as tall as the Root
 * (the control height, so the hit area equals the control, never under `--panux-target-min` on
 * either axis) and `stepper-size` wide. Transparent: it paints no fill, only the glyph in
 * `stepper-color` and a hairline divider on its inline-start side. Disabled (the bounds, a
 * disabled or read-only input) is `data-disabled`, drawn muted; a hover draws the text colour.
 */
export const numberInputStepper = style({
  position: 'absolute',
  insetBlock: hairline,
  boxSizing: 'border-box',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  inlineSize: numberInputVars.stepperSize,
  minInlineSize: staticVars.target.min,
  minBlockSize: staticVars.target.min,
  margin: 0,
  padding: 0,
  border: 'none',
  borderInlineStart: `${hairline} solid ${colorVars.border.default}`,
  // The divider takes a hairline off the content box on the start side; the same hairline of padding on the end side keeps the glyph centred in the button, not half a hairline toward the end.
  paddingInlineEnd: hairline,
  borderRadius: 0,
  backgroundColor: 'transparent',
  color: numberInputVars.stepperColor,
  fontFamily: staticVars.font.family.ui,
  cursor: 'pointer',
  userSelect: 'none',
  touchAction: 'manipulation',
  selectors: {
    '&:hover:not([data-disabled])': { color: colorVars.accent.text },
    '&[data-disabled]': { color: colorVars.fg.muted, cursor: 'not-allowed' },
  },
  '@media': {
    '(forced-colors: active)': {
      // The glyph and divider take ButtonText. No ButtonFace fill: the stepper's square corner would paint over the input's rounded border at the inline end (the box looked clipped in Chromium), and the glyph already sits on the input's own forced Field background.
      color: 'ButtonText',
      backgroundColor: 'transparent',
      borderInlineStartColor: 'ButtonText',
      selectors: {
        '&:hover:not([data-disabled])': { color: 'Highlight' },
        '&[data-disabled]': { color: 'GrayText', borderInlineStartColor: 'GrayText' },
      },
    },
  },
});

/** The decrement sits next to the input text, the increment on the very end: `[ value | - | + ]`. */
export const numberInputDecrement = style({
  insetInlineEnd: `calc(${stepperWidth} + ${hairline})`,
});
export const numberInputIncrement = style({ insetInlineEnd: hairline });

/** The private minus and plus glyphs: 16 by 16 grid, drawn in `currentColor`, sized to one rem. */
export const numberInputGlyph = style({
  inlineSize: '1rem',
  blockSize: '1rem',
  flexShrink: 0,
  pointerEvents: 'none',
});
