import { colorVars, staticVars } from '@panux-ui/tokens';
import { createGlobalThemeContract, style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { errorMessageStyle } from '../styles/errorMessage';

/**
 * Component-tier CSS variable contract for `Fieldset`: the five values a consumer
 * can override per instance (`style`, a class, or a wrapper). Same
 * `createGlobalThemeContract` reasoning as `Field`: the contract returns
 * `var(--<name>)` for exactly the literal written, so the documented names stay
 * hash-free. Every name starts with `--panux-fieldset-`, and Fieldset never
 * declares a `--panux-field-*` name (that prefix belongs to the Field component;
 * a Fieldset that wants its Fields' inline labels aligned sets Field's
 * `--panux-field-label-inline-size` on its own wrapper, not here).
 */
const FIELDSET_VAR_NAMES = {
  gap: 'panux-fieldset-gap',
  padding: 'panux-fieldset-padding',
  legendColor: 'panux-fieldset-legend-color',
  legendFontSize: 'panux-fieldset-legend-font-size',
  errorColor: 'panux-fieldset-error-color',
} as const;

export const fieldsetVars = createGlobalThemeContract(FIELDSET_VAR_NAMES);

const sp = staticVars.space;

/**
 * The root: a reset of the browser's fieldset (no border, padding or margin, and
 * `min-inline-size: 0` because a fieldset otherwise refuses to shrink below its
 * content) and a column the parts stack in. The gap between the parts is `gap`;
 * the gap under the legend is a margin on the legend, because a fieldset's
 * rendered legend is not a flex item, so `gap` never reaches it. There are no
 * variant axes: a group of fields has no size, variant or scheme of its own.
 */
const root = style({
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  gap: fieldsetVars.gap,
  minInlineSize: 0,
  margin: 0,
  padding: fieldsetVars.padding,
  border: 0,
  fontFamily: staticVars.font.family.ui,
  vars: {
    [fieldsetVars.gap]: sp['3'],
    [fieldsetVars.padding]: '0',
    [fieldsetVars.legendColor]: colorVars.fg.default,
    [fieldsetVars.legendFontSize]: staticVars.font.size.md,
    [fieldsetVars.errorColor]: colorVars.danger.text,
  },
  '@media': {
    '(forced-colors: active)': {
      vars: { [fieldsetVars.legendColor]: 'CanvasText', [fieldsetVars.errorColor]: 'CanvasText' },
    },
  },
});

export const fieldsetRecipe = recipe(
  { base: root },
  // A debug id: without one the class name is generated as `undefined_...`.
  'fieldset',
);

/**
 * The legend. `padding: 0` removes the browser's inline padding, and the margin
 * under it is the gap to the first part (see the root). A consumer padding on the
 * root sits below the legend, as in a native fieldset. Disabled mutes it through
 * the group's own `data-disabled` (the part carries it), and forced colors paint a
 * disabled legend with the system GrayText.
 */
export const fieldsetLegend = style({
  margin: 0,
  marginBlockEnd: fieldsetVars.gap,
  padding: 0,
  // WebKit stretches a rendered legend to the fieldset's full width inside a column flex
  // container (Chromium and Firefox shrink-wrap it); fit-content makes all three agree, so a
  // consumer border is interrupted only behind the legend text.
  inlineSize: 'fit-content',
  maxInlineSize: '100%',
  color: fieldsetVars.legendColor,
  fontFamily: staticVars.font.family.ui,
  fontSize: fieldsetVars.legendFontSize,
  fontWeight: staticVars.font.weight.semibold,
  lineHeight: staticVars.font.lineHeight.snug,
  selectors: {
    '&:where([data-disabled])': { color: colorVars.fg.muted },
  },
  '@media': {
    '(forced-colors: active)': {
      selectors: { '&:where([data-disabled])': { color: 'GrayText' } },
    },
  },
});

export const fieldsetDescription = style({
  color: colorVars.fg.muted,
  fontFamily: staticVars.font.family.ui,
  fontSize: staticVars.font.size.sm,
  lineHeight: staticVars.font.lineHeight.snug,
  '@media': {
    '(forced-colors: active)': {
      color: 'CanvasText',
      selectors: { '&:where([data-disabled])': { color: 'GrayText' } },
    },
  },
});

/**
 * The group error, in the shape `Field.Error` and `Fieldset.Error` share
 * (`../styles/errorMessage.ts`): a non-text triangle glyph on `::before`, `aria-hidden` by
 * construction because the component never adds children to core's error part (children are
 * the message). Under forced colors the error colour variable maps to CanvasText on the root.
 */
export const fieldsetError = style(errorMessageStyle(fieldsetVars.errorColor));
