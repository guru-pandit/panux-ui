import { createGlobalThemeContract } from '@vanilla-extract/css';

/**
 * The slot contract between a `Field` (which places its label) and the text
 * control inside it (`Input`, `Textarea`): three custom properties a Field Root
 * may set on itself and the control reads with `fallbackVar`.
 *
 * - `--panux-field-control-padding-block-start` and `-end`: the block padding
 *   the control paints, so a floating or inside label has room at the top.
 * - `--panux-field-placeholder-opacity`: 0 hides the placeholder while a
 *   floating label rests on it, 1 shows it.
 *
 * Without a Field, or with a Field that does not place the label over the
 * control, the variables are unset (a Field Root seeds them to `initial`, which
 * is the guaranteed-invalid value), so every `fallbackVar` falls through to the
 * control's own default and the control looks exactly as it does standalone.
 *
 * Same `createGlobalThemeContract` (not `createThemeContract`) reasoning as the
 * component contracts: the contract returns `var(--<name>)` for exactly the
 * literal written, so the names stay hash-free. It is a `.css.ts` module, so the
 * names are declared once for the controls and for the Field that sets them.
 */
export const fieldSlot = createGlobalThemeContract({
  paddingBlockStart: 'panux-field-control-padding-block-start',
  paddingBlockEnd: 'panux-field-control-padding-block-end',
  placeholderOpacity: 'panux-field-placeholder-opacity',
});
