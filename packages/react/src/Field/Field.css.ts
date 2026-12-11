import { colorVars, densityVars, staticVars } from '@panux-ui/tokens';
import {
  createGlobalThemeContract,
  fallbackVar,
  globalStyle,
  style,
  type StyleRule,
} from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { controlSchemes } from '../styles/control';
import { controlSizeValues } from '../styles/controlSizes';
import { errorMessageStyle } from '../styles/errorMessage';
import { fieldSlot } from '../styles/fieldSlot.css';
import { multilineFullRadius } from '../styles/multilineRadius';

/**
 * Component-tier CSS variable contract for `Field`: the six values a consumer can
 * override per instance (`style`, a class, or a wrapper). Same
 * `createGlobalThemeContract` reasoning as `Button` and `Input`: the contract
 * returns `var(--<name>)` for exactly the literal written, so the documented
 * names stay hash-free. Every name starts with `--panux-field-`, and none starts
 * with `--panux-fieldset` (that prefix belongs to the Fieldset component).
 *
 * `labelInlineSize` is the one variable the Root does NOT seed: a Form or a
 * Fieldset wrapper aligns the labels of many inline Fields with one declaration,
 * and a Root that seeded it would re-declare it on every Field and break that.
 * It is read with the fallback `30%`. The slot variables a floating or inside
 * Field writes for its control (`--panux-field-control-*` and
 * `--panux-field-placeholder-opacity`) are declared in `../styles/fieldSlot.css.ts`
 * and are not part of this contract.
 */
const FIELD_VAR_NAMES = {
  gap: 'panux-field-gap',
  labelInlineSize: 'panux-field-label-inline-size',
  labelColor: 'panux-field-label-color',
  descriptionColor: 'panux-field-description-color',
  errorColor: 'panux-field-error-color',
  labelBg: 'panux-field-label-bg',
} as const;

export const fieldVars = createGlobalThemeContract(FIELD_VAR_NAMES);

/**
 * The single source of the default axis value: `defaultVariants` below reads it
 * and so does `Field.tsx` (the always-present `data-label-placement`), so the
 * attribute and the recipe can never drift.
 */
export const FIELD_DEFAULTS = {
  labelPlacement: 'stacked',
} as const;

const sp = staticVars.space;
const hairline = staticVars.borderWidth.hairline;
const thin = staticVars.borderWidth.thin;
const lineHeightTight = staticVars.font.lineHeight.tight;
const xs = staticVars.font.size.xs;
const density = fallbackVar(densityVars.density, '1');

// The block geometry of a floating or an inside label, in one place so the slot
// the Field writes for the control and the label's own offsets cannot drift.
// padding-block-start = space.2 (scaled by density) + one xs line; padding-block-end = space.2.
// The xs line is type, not spacing, so density does not scale it.
const padStart = `calc(${sp['2']} * ${density} + ${xs} * ${lineHeightTight})`;
const padEnd = `calc(${sp['2']} * ${density})`;
// The floated label sits one space.1 (scaled) under the top edge, inside the border.
const floatedTop = `calc(${sp['1']} * ${density} + ${hairline})`;
// A resting Textarea label sits on the textarea's first line: border plus the start padding.
const restingTop = `calc(${sp['2']} * ${density} + ${xs} * ${lineHeightTight} + ${hairline})`;
// A resting single-line label is vertically CENTRED in the control box: (box - label line) / 2.
// The box is the control's own block size (`max(height token, padStart + padEnd + one line +
// both edges)`, see `styles/control.ts`, the same terms and the same density scaling), the label
// line is `fontSize * tight`. A calc() length, not a percentage of the Root (the Root also holds
// the description and the error) and not a transform, so `inset-block-start` still transitions.
const restingCentre = (size: 'sm' | 'md' | 'lg', font: string): string =>
  `calc((max(${staticVars.control.height[size]}, calc(${padStart} + ${padEnd} + ${SIZES[size].font} * ${lineHeightTight} + 2 * ${hairline})) - ${font} * ${lineHeightTight}) / 2)`;

/**
 * Per control size: the inline padding the control paints and the control's own
 * font size (the resting label matches it). Read from the one table the control
 * fragment uses (`../styles/controlSizes.ts`), so the pairs cannot drift.
 */
const SIZES = {
  sm: controlSizeValues('sm'),
  md: controlSizeValues('md'),
  lg: controlSizeValues('lg'),
} as const;
// Every size rule below is the generic (md) rule plus one rule per OTHER size, at a higher
// specificity, so an md rule would only repeat the generic one.
const SIZE_KEYS = ['sm', 'lg'] as const;
const ALL_SIZE_KEYS = ['sm', 'md', 'lg'] as const;
const RADIUS_KEYS = ['none', 'sm', 'md', 'lg', 'full'] as const;

// The filled-state detection with core unchanged: the label rests only when the
// control shows its placeholder and is neither focused nor autofilled. Every
// other case (no placeholder, `:has` or `:autofill` unsupported, a date input)
// leaves the label floated, which is the safe state.
const REST = ':placeholder-shown:not(:focus):not(:autofill)';
// Controls that never rest the label, whatever `:placeholder-shown` says: the native
// date and time types show a format mask in some engines (a WebKit port matches
// `:placeholder-shown` on them), and a consumer's empty placeholder is the documented
// "keep the label floated" choice. Both stay floated. The Input's own default placeholder
// is a single space, which is not excluded.
const NOT_RESTING = ':not([type=date],[type=datetime-local],[type=month],[type=time],[type=week],[placeholder=""])';
const resting = (extra = ''): string => `[data-panux-control${extra}]${NOT_RESTING}${REST}`;
const controlSize = (size: string): string => `[data-panux-control~=${size}]`;

/**
 * The root class: the positioning context for an overlaid label, the column the
 * parts stack in, and every default value. It seeds the three slot variables to
 * `initial` (the guaranteed-invalid value) so a Field that does not overlay its
 * label never lets a value reach a nested control, and the placement variants
 * below write them. `label-inline-size` is deliberately absent here.
 */
const root = style({
  position: 'relative',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  gap: fieldVars.gap,
  minInlineSize: 0,
  fontFamily: staticVars.font.family.ui,
  vars: {
    [fieldVars.gap]: sp['1'],
    [fieldVars.labelColor]: colorVars.fg.muted,
    [fieldVars.descriptionColor]: colorVars.fg.muted,
    [fieldVars.errorColor]: colorVars.danger.text,
    [fieldVars.labelBg]: colorVars.bg.canvas,
    [fieldSlot.paddingBlockStart]: 'initial',
    [fieldSlot.paddingBlockEnd]: 'initial',
    [fieldSlot.placeholderOpacity]: 'initial',
  },
  '@media': {
    '(forced-colors: active)': {
      // A stacked or inline label sits on the page, so its pair is CanvasText; the overlaid
      // (floating, inside) label sits on the control, so those placements map it to FieldText.
      vars: { [fieldVars.labelColor]: 'CanvasText' },
      selectors: { '&[data-disabled]': { vars: { [fieldVars.labelColor]: 'GrayText' } } },
    },
  },
});

/** Stacked: the label above the control, in normal flow. Wraps, never truncates. */
const stacked = style({ alignItems: 'stretch' });

// The Textarea label band is an opaque surface behind the label, so scrolled text does not
// show through. Its colour is `--panux-field-label-bg`, which the Root DERIVES from the
// control's own fill: the control carries its variant, scheme and disabled state in its hook
// (`data-panux-control`) and its own `data-disabled`, and a sibling cannot read a variable on
// it, so the Root reads them with `:has`. Outline paints no fill, so the band is the canvas
// (the seed); a disabled outline is transparent too, so it stays canvas. Subtle paints the
// scheme tint (`controlSchemeTint`), and the disabled subtle fill is `neutral.bg`
// (`controlVariant`). `:where()` keeps the derivation at the specificity of the Root's own
// seed, so a consumer's class that assigns the variable still wins by order, as it always did.
const SUBTLE_TEXTAREA = '[data-panux-control~=textarea][data-panux-control~=subtle]';
const SCHEME_KEYS = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
function bandBackground(): Record<string, StyleRule> {
  const selectors: Record<string, StyleRule> = {};
  for (const scheme of SCHEME_KEYS) {
    selectors[`&:where(:has(${SUBTLE_TEXTAREA}[data-panux-control~=${scheme}]))`] = {
      vars: { [fieldVars.labelBg]: controlSchemes[scheme].tint },
    };
  }
  // After the scheme rules: the disabled fill replaces the tint.
  selectors[`&:where(:has(${SUBTLE_TEXTAREA}[data-disabled]))`] = {
    vars: { [fieldVars.labelBg]: colorVars.neutral.bg },
  };
  return selectors;
}

// The overlaid label sits on the control, not on the page: its forced-colors pair is FieldText.
const overlaidForcedColors = {
  '(forced-colors: active)': { vars: { [fieldVars.labelColor]: 'FieldText' } },
} as const;

/**
 * Floating: the label rests inside the control like a placeholder and floats to
 * the top edge when the control is focused or filled. The Root writes the block
 * padding the control needs for the floated label; while the control shows its
 * (invisible) placeholder and is unfocused the Root hides the real placeholder.
 */
const floating = style({
  vars: {
    [fieldSlot.paddingBlockStart]: padStart,
    [fieldSlot.paddingBlockEnd]: padEnd,
  },
  selectors: {
    [`&:has(${resting()})`]: { vars: { [fieldSlot.placeholderOpacity]: '0' } },
    ...bandBackground(),
  },
  '@media': overlaidForcedColors,
});

/** Inside: a compact label always at the top of the box; no motion, the placeholder always shows. */
const inside = style({
  vars: {
    [fieldSlot.paddingBlockStart]: padStart,
    [fieldSlot.paddingBlockEnd]: padEnd,
  },
  selectors: bandBackground(),
  '@media': overlaidForcedColors,
});

/** The width below which an inline Field stacks, as a container query on the Root. */
const INLINE_STACK_BELOW = '28rem';

/**
 * Inline: a two-column grid, the label in column 1 and every other child in
 * column 2. `container-type: inline-size` is set on inline Roots ONLY (it makes
 * the element contain its inline size, which no other placement wants), and
 * below the container width every child spans both columns.
 */
const inline = style({
  display: 'grid',
  gridTemplateColumns: `minmax(0, ${fallbackVar(fieldVars.labelInlineSize, '30%')}) minmax(0, 1fr)`,
  columnGap: sp['3'],
  rowGap: fieldVars.gap,
  alignItems: 'start',
  containerType: 'inline-size',
});

export const fieldRecipe = recipe(
  {
    base: root,
    variants: {
      labelPlacement: { stacked, floating, inline, inside },
    },
    defaultVariants: FIELD_DEFAULTS,
  },
  // A debug id: without one the variant class names are generated as `undefined_...`.
  'field',
);

// ---------------------------------------------------------------------------
// The label
// ---------------------------------------------------------------------------

const labelText = style({ minInlineSize: 0 });
const labelIndicator = style({ display: 'none', flex: 'none', marginInlineStart: '0.25em' });

function labelStyle(): StyleRule {
  const selectors: Record<string, StyleRule> = {};
  const media: Record<string, StyleRule> = {};
  const coarse: Record<string, StyleRule> = {};
  const overlay = [floating, inside] as const;

  // Inline: the label is the first column; below the container width it spans both.
  selectors[`${inline} > &`] = {
    gridColumn: 1,
    gridRow: 1,
    alignSelf: 'first baseline',
    overflowWrap: 'anywhere',
  };

  // Overlay (floating and inside): the FLOATED geometry is the default, so a
  // browser without `:has` or `:autofill` shows the label floated, never over text.
  for (const placement of overlay) {
    selectors[`${placement} &`] = {
      position: 'absolute',
      insetInlineStart: `calc(${SIZES.md.padInline} + ${hairline})`,
      insetBlockStart: floatedTop,
      maxInlineSize: `calc(100% - 2 * (${SIZES.md.padInline} + ${hairline}))`,
      display: 'flex',
      alignItems: 'baseline',
      boxSizing: 'border-box',
      margin: 0,
      pointerEvents: 'none',
      whiteSpace: 'nowrap',
      fontSize: xs,
    };
    for (const size of SIZE_KEYS) {
      selectors[`${placement}:has(${controlSize(size)}) &`] = {
        insetInlineStart: `calc(${SIZES[size].padInline} + ${hairline})`,
        maxInlineSize: `calc(100% - 2 * (${SIZES[size].padInline} + ${hairline}))`,
      };
    }
  }
  // The inside label is always a compact medium-weight line; floating keeps the
  // control's own weight so the label does not change weight as it moves.
  selectors[`${inside} &`] = {
    ...(selectors[`${inside} &`] as StyleRule),
    fontWeight: staticVars.font.weight.medium,
  };
  // Floating: the only placement that animates, and only these two properties, on the
  // duration token (so reduced motion collapses it) with the standard easing. No transform.
  selectors[`${floating} &`] = {
    ...(selectors[`${floating} &`] as StyleRule),
    fontWeight: staticVars.font.weight.regular,
    transitionProperty: 'font-size, inset-block-start',
    transitionDuration: staticVars.duration.fast,
    transitionTimingFunction: staticVars.easing.standard,
  };

  // Floating, resting: the control shows its placeholder and is unfocused. The label
  // takes the control's size and is centred vertically in the control box (a Textarea overrides
  // this below: its label sits on the first line). The generic rule is the md one, then
  // one rule per other size at a higher specificity (it names the size in the hook).
  selectors[`${floating}:has(${resting()}) &`] = {
    fontSize: SIZES.md.font,
    insetBlockStart: restingCentre('md', SIZES.md.font),
  };
  coarse[`${floating}:has(${resting()}) &`] = {
    fontSize: `max(1rem, ${SIZES.md.font})`,
    insetBlockStart: restingCentre('md', `max(1rem, ${SIZES.md.font})`),
  };
  for (const size of SIZE_KEYS) {
    const selector = `${floating}:has(${resting(`~=${size}`)}) &`;
    selectors[selector] = { fontSize: SIZES[size].font, insetBlockStart: restingCentre(size, SIZES[size].font) };
    coarse[selector] = {
      fontSize: `max(1rem, ${SIZES[size].font})`,
      insetBlockStart: restingCentre(size, `max(1rem, ${SIZES[size].font})`),
    };
  }

  // Textarea: an opaque band over the lines scrolled under the label, coloured by
  // `--panux-field-label-bg` (the Root derives it from the control's fill, see
  // `bandBackground`). Floated and inside only; a resting label has nothing under it.
  const textarea = controlSize('textarea');
  for (const placement of overlay) {
    selectors[`${placement}:has(${textarea}) &`] = {
      backgroundColor: fieldVars.labelBg,
      insetInlineStart: hairline,
      insetInlineEnd: hairline,
      maxInlineSize: 'none',
      paddingInlineStart: SIZES.md.padInline,
      paddingInlineEnd: SIZES.md.padInline,
      paddingBlockStart: `calc(${sp['1']} * ${density})`,
      paddingBlockEnd: `calc(${sp['1']} * ${density})`,
      insetBlockStart: hairline,
    };
    for (const size of SIZE_KEYS) {
      selectors[`${placement}:has(${textarea}${controlSize(size)}) &`] = {
        paddingInlineStart: SIZES[size].padInline,
        paddingInlineEnd: SIZES[size].padInline,
      };
    }
  }
  // The band sits flush inside the border (inset by the border width), so its two outer
  // corners are rounded by the textarea's radius minus that width: concentric with the inner
  // edge of the border, and no square corner pokes past the rounded one. The radius step is
  // named in the control's hook (`radius-<step>`; a variable on the control is not visible to
  // this sibling). Logical corners, so RTL mirrors. The band's lower corners stay square.
  // `full` on a textarea is the capped multi-line radius (../styles/multilineRadius.ts, the same
  // definition Textarea.css.ts assigns), never the 9999px pill token the band could not follow.
  // An invalid textarea's edge is `thin`, so its corner is the step minus that width.
  for (const [marker, width] of [['', hairline], ['[data-invalid]', thin]] as const) {
    for (const placement of overlay) {
      for (const radius of RADIUS_KEYS) {
        const step = radius === 'full' ? multilineFullRadius : staticVars.radius[radius];
        const corner = radius === 'none' ? '0' : `calc(${step} - ${width})`;
        selectors[`${placement}:has(${textarea}${marker}${controlSize(`radius-${radius}`)}) &`] = {
          borderStartStartRadius: corner,
          borderStartEndRadius: corner,
        };
      }
    }
  }
  // An invalid textarea paints a `thin` edge (not a hairline), and `data-invalid` is the one
  // marker core puts on the control for it. The band is inset by the edge it sits inside, so it
  // does not cover the inner part of the thicker edge, and the label text stays where it was
  // (the control's own padding shrinks by the same difference, so its text does not move either):
  // the inset grows by the extra and the band's padding shrinks by it. The corners follow.
  const invalidExtra = `(${thin} - ${hairline})`;
  const invalidTextarea = `${textarea}[data-invalid]`;
  for (const placement of overlay) {
    selectors[`${placement}:has(${invalidTextarea}) &`] = {
      insetInlineStart: thin,
      insetInlineEnd: thin,
      insetBlockStart: thin,
      paddingBlockStart: `calc(${sp['1']} * ${density} - ${invalidExtra})`,
    };
    for (const size of ALL_SIZE_KEYS) {
      selectors[`${placement}:has(${invalidTextarea}${controlSize(size)}) &`] = {
        paddingInlineStart: `calc(${SIZES[size].padInline} - ${invalidExtra})`,
        paddingInlineEnd: `calc(${SIZES[size].padInline} - ${invalidExtra})`,
      };
    }
  }
  selectors[`${floating}:has(${resting('~=textarea')}) &`] = {
    backgroundColor: 'transparent',
    paddingBlockStart: 0,
    paddingBlockEnd: 0,
    insetBlockStart: restingTop,
    // The textarea's lines are snug, the label's own line is tight: the resting label takes the
    // textarea's line height so its text sits on the first line instead of about a pixel above.
    lineHeight: staticVars.font.lineHeight.snug,
  };
  // The same first-line top under a coarse pointer, after the centred coarse rules above (the
  // coarse media block is emitted after every plain rule, so it would otherwise win by order).
  coarse[`${floating}:has(${resting('~=textarea')}) &`] = { insetBlockStart: restingTop };

  // Disabled keeps the muted colour (the Root reassigns the label colour variable).
  selectors['&[data-disabled]'] = { cursor: 'not-allowed' };

  media['(prefers-reduced-motion: reduce)'] = {
    selectors: { [`${floating} &`]: { transition: 'none' } },
  };
  media['(pointer: coarse)'] = { selectors: coarse };

  // Inline, narrow container: the label spans both columns and stops baseline alignment.
  const container = {
    [`(max-inline-size: ${INLINE_STACK_BELOW})`]: {
      selectors: { [`${inline} > &`]: { gridColumn: '1 / -1', alignSelf: 'auto' } },
    },
  };

  return {
    color: fieldVars.labelColor,
    fontFamily: staticVars.font.family.ui,
    fontSize: staticVars.font.size.sm,
    fontWeight: staticVars.font.weight.medium,
    lineHeight: lineHeightTight,
    selectors,
    '@media': media,
    '@container': container,
  };
}

export const fieldLabel = style(labelStyle());

// Required marker: drawn only for a required Field (the label carries `data-required`),
// so the server HTML needs no hook to know it.
globalStyle(`${fieldLabel}[data-required] > ${labelIndicator}`, { display: 'inline' });

// The text span ellipsises in the overlay placements (single line, full text stays
// the accessible name); stacked and inline wrap.
for (const placement of [floating, inside]) {
  globalStyle(`${placement} ${labelText}`, {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  });
}

export const fieldLabelText = labelText;
export const fieldLabelIndicator = labelIndicator;

// ---------------------------------------------------------------------------
// Description and error
// ---------------------------------------------------------------------------

export const fieldDescription = style({
  color: fieldVars.descriptionColor,
  fontFamily: staticVars.font.family.ui,
  fontSize: staticVars.font.size.sm,
  lineHeight: staticVars.font.lineHeight.snug,
  '@media': {
    '(forced-colors: active)': { color: 'CanvasText' },
  },
});

/**
 * The error message, in the shape `Field.Error` and `Fieldset.Error` share
 * (`../styles/errorMessage.ts`): a non-text triangle glyph on `::before`. The component
 * never adds children to core's error part, because children would win the message
 * precedence over the validator's and the browser's messages. Under forced colors the
 * message and its glyph sit on the page, so they take CanvasText.
 */
export const fieldError = style(errorMessageStyle(fieldVars.errorColor, 'CanvasText'));

// Inline: every child but the label sits in column 2 (below the container width, in
// both columns). `:where` keeps the exclusion at zero specificity.
globalStyle(`${inline} > :where(:not(${fieldLabel}))`, { gridColumn: 2 });
globalStyle(`${inline} > :where(:not(${fieldLabel}))`, {
  '@container': {
    [`(max-inline-size: ${INLINE_STACK_BELOW})`]: { gridColumn: '1 / -1' },
  },
});

// Inline: the control joins the label's first-baseline group. A grid item with
// `align-self: first baseline` shares one baseline with the other baseline-aligned items
// of its row, so the label's text sits on the control's FIRST text line (an input's text,
// a textarea's first line) instead of at the cell top, where the control's border and
// padding put its text lower. Only the control: the description and error keep the grid's
// `align-items: start`. The control is found by the hook every Forms control carries.
// Below the container width the label has its own row, so the control goes back to auto.
globalStyle(`${inline} > [data-panux-control]`, {
  alignSelf: 'first baseline',
  '@container': {
    [`(max-inline-size: ${INLINE_STACK_BELOW})`]: { alignSelf: 'auto' },
  },
});

// The Number Input is the one control whose hook sits one level down: the grid item is its
// wrapper and `data-panux-control` is on the input inside it. The same alignment, found
// through the hook, so the label baseline meets the input text. Additive: nothing else matches.
globalStyle(`${inline} > :has(> [data-panux-control~=number-input])`, {
  alignSelf: 'first baseline',
  '@container': {
    [`(max-inline-size: ${INLINE_STACK_BELOW})`]: { alignSelf: 'auto' },
  },
});
