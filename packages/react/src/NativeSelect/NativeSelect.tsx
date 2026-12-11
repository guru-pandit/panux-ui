import { FieldControl } from '@panux-ui/core/field';
import { warnOnce } from '@panux-ui/core/warn';
import { forwardRef, isValidElement, type ChangeEvent, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import { knownAxisValue } from '../styles/controlHook';
import { NATIVE_SELECT_DEFAULTS, nativeSelectRecipe } from './NativeSelect.css';

// `size` is the native visible-rows attribute and `multiple` is left out (one value only), so
// `size` is re-declared below as the axis with its own JSDoc; the docgen props table reads it.
export type NativeSelectProps = Omit<ComponentPropsWithoutRef<'select'>, 'size' | 'multiple'> & {
  /**
   * Surface treatment. Outline is a transparent field with a border. Subtle
   * fills the field with the tint of its colorScheme (a faint accent tint by
   * default) and keeps the border.
   * @default 'outline'
   */
  variant?: 'outline' | 'subtle';
  /**
   * Control height, inline padding and type size. The height reads the
   * density-aware control height token and never falls under the minimum
   * target size. It replaces the native visible-rows attribute, which is not
   * accepted: this is always a one-row drop-down.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius, read from the radius tokens.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * The color of the focus ring, of the hover border and of the subtle variant
   * fill. It changes nothing else: an invalid select is always the danger color
   * (its border, its thicker edge and its focus ring), whatever the scheme. The
   * danger scheme looks like an invalid select on hover and focus, but at rest it
   * keeps the neutral edge (outline) or the danger tint fill (subtle): it signals
   * a destructive or critical field, not an error. For a custom color set the
   * --panux-native-select-accent variable, which moves the ring and the hover
   * border together.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /**
   * Marks the select invalid on its own. It is combined with the surrounding
   * Field: either one being invalid makes the select invalid, which sets
   * aria-invalid and data-invalid and draws the danger edge.
   */
  invalid?: boolean;
  /**
   * Makes the select read-only. A native select has no readonly attribute, so
   * this is emulated: aria-readonly and data-readonly are set, the pointer and
   * the keys that open or change the select are blocked, and a change that
   * gets through is put back. The select stays focusable and its value still
   * submits with the form. It is combined with the surrounding Field: either
   * one being read-only makes the select read-only.
   */
  readOnly?: boolean;
  /**
   * Text for a first, empty option (value "") shown muted while it is the
   * selected one, such as "Choose a country". The option stays enabled and
   * selectable, so a required select is invalid (valueMissing) until the user
   * picks a real option, and the placeholder is not a name: label the select.
   * Ignored with asChild, where you render the empty option yourself.
   */
  placeholder?: string;
  /**
   * Called with the new value and the change event on every change, after
   * onChange. value and defaultValue are the native attributes, not React
   * state: the value is not mirrored, so form.reset() and browser autofill keep
   * working. Pass value together with onValueChange (or onChange) to control
   * the select.
   */
  onValueChange?: (value: string, event: ChangeEvent<HTMLSelectElement>) => void;
  /**
   * Render the single child element, which must be a select, in place of the
   * native select, merging this component's props and ref onto it. The child's
   * own id, disabled, required and the other native attributes are honored, and
   * the data attributes are always the control's own. A child that is a plain
   * element other than select logs a development warning.
   */
  asChild?: boolean;
};

/**
 * A native select: a real select element, not a custom listbox, with variant,
 * size, radius and colorScheme axes, token-driven styling and Field
 * integration. The browser draws and owns the picker, so touch, screen readers,
 * type-ahead and the platform list all work as the user expects. Inside a Field
 * it takes its id, its described-by list and its validation triggers from the
 * Field; outside one it is a standalone control with the same attributes. Set
 * disabled, required and read-only on the Field when there is one, so the
 * label, description and error stay in step.
 *
 * It is server-safe: it renders the headless field control from
 * @panux-ui/core, which carries the state wiring. Children are option and
 * optgroup elements. The chevron is drawn by the recipe on the select itself, in
 * the --panux-native-select-indicator-color variable, mirrored for right to left
 * and drawn in the system text color under forced colors. The select dark theme
 * sets a local color-scheme so the native list matches. A select has no native
 * read-only attribute, so a read-only select (from the readOnly prop or the Field)
 * is emulated: it carries aria-readonly and data-readonly, ignores the pointer
 * and the keys that open or change it, and puts back any change that gets
 * through, while its value still submits with the form. It never has the native
 * required attribute while it is read-only.
 *
 * The value is uncontrolled by default (defaultValue) or controlled (value with
 * onValueChange or onChange), as the native element, which is why form.reset()
 * restores defaultValue. There is one value: multiple is not supported (use a
 * group of checkboxes), and passing it logs a development warning. In
 * development a select with no accessible name logs one warning.
 *
 * The component-tier CSS variables are --panux-native-select-bg, -fg,
 * -placeholder, -border-color, -radius, -height, -padding-inline, -font-size,
 * -accent (the focus ring and hover border color) and -indicator-color (the
 * chevron); see NativeSelect.css.ts. The accepted props are every native select
 * attribute except size and multiple, plus the props above.
 *
 * The public unions above are hand-declared, not derived via RecipeVariants of
 * nativeSelectRecipe (see NativeSelect.css.ts): every derived shape was verified
 * to break react-docgen-typescript's prop extraction.
 *
 * @example
 * <NativeSelect aria-label="Country" placeholder="Choose a country">
 *   <option value="de">Germany</option>
 *   <option value="fr">France</option>
 * </NativeSelect>
 *
 * @dataAttribute data-invalid Present, with an empty value, when the select is invalid, from its own invalid prop or from the surrounding Field.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator of the surrounding Field is running.
 * @dataAttribute data-required Present, with an empty value, when the select is required, from its own required prop or from the surrounding Field.
 * @dataAttribute data-disabled Present, with an empty value, when the select is disabled, from its own disabled prop, the surrounding Field or a disabled Fieldset.
 * @dataAttribute data-readonly Present, with an empty value, when the select is read-only, from its own readOnly prop or from the surrounding Field.
 * @cssVariable --panux-native-select-bg The background color of the select.
 * @cssVariable --panux-native-select-fg The text color of the select.
 * @cssVariable --panux-native-select-placeholder The text color while the empty placeholder option is selected.
 * @cssVariable --panux-native-select-border-color The resting edge color.
 * @cssVariable --panux-native-select-radius The corner radius.
 * @cssVariable --panux-native-select-height The control height (the minimum target size still applies).
 * @cssVariable --panux-native-select-padding-inline The inline padding; the chevron sits inside it on the inline-end side.
 * @cssVariable --panux-native-select-font-size The text size (never under 16px on a coarse pointer).
 * @cssVariable --panux-native-select-accent The focus ring and hover edge color, set by colorScheme.
 * @cssVariable --panux-native-select-indicator-color The color of the chevron.
 * @keyboard Tab => Moves focus to the select (native browser behavior).
 * @keyboard Shift+Tab => Moves focus to the previous focusable element (native browser behavior).
 * @keyboard Space => Opens the native list; with it open, picks the highlighted option (native browser behavior; blocked when read-only).
 * @keyboard Enter => Picks the highlighted option in the open list, or submits the enclosing form when closed on some platforms (native browser behavior; blocked when read-only).
 * @keyboard Alt+ArrowDown => Opens the native list (native browser behavior; blocked when read-only).
 * @keyboard ArrowDown => Selects the next option, or moves the highlight in the open list (native browser behavior; blocked when read-only).
 * @keyboard ArrowUp => Selects the previous option, or moves the highlight in the open list (native browser behavior; blocked when read-only).
 * @keyboard Typeahead => Typing characters selects the next option whose text starts with them (native browser behavior; blocked when read-only).
 */
export const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(function NativeSelect(
  { variant, size, radius, colorScheme, asChild, className, placeholder, children, ...rest },
  ref,
) {
  if (process.env.NODE_ENV !== 'production') {
    if ((rest as { multiple?: boolean }).multiple) {
      warnOnce(
        'NativeSelect:multiple-unsupported',
        'NativeSelect does not support `multiple`: it is a one-row drop-down with a single value, and a read-only select and the Field assume that. Use a group of checkboxes for several values.',
      );
    }
    if (asChild && isValidElement(children) && typeof children.type === 'string' && children.type !== 'select') {
      warnOnce(
        'NativeSelect:asChild-not-select',
        `NativeSelect with asChild needs a \`select\` child, but got \`${children.type}\`. A select child is what holds the options, the value and the read-only emulation.`,
      );
    }
  }

  return (
    <FieldControl
      {...rest}
      ref={ref}
      as="select"
      asChild={asChild}
      // The reserved internal hook (`data-panux-*`, never part of the documented contract): the
      // kind and the resolved axes a Field reads. Each value is a known recipe key or the
      // default, so a loose value cannot add a token. It is NativeSelect's own, so it is spread
      // after `rest`. A select never matches `:placeholder-shown`.
      data-panux-control={[
        'select',
        knownAxisValue(nativeSelectRecipe.classNames.variants.variant, variant, NATIVE_SELECT_DEFAULTS.variant),
        knownAxisValue(nativeSelectRecipe.classNames.variants.size, size, NATIVE_SELECT_DEFAULTS.size),
        knownAxisValue(
          nativeSelectRecipe.classNames.variants.colorScheme,
          colorScheme,
          NATIVE_SELECT_DEFAULTS.colorScheme,
        ),
      ].join(' ')}
      className={cx(nativeSelectRecipe({ variant, size, radius, colorScheme }), className)}
    >
      {asChild || placeholder === undefined ? (
        children
      ) : (
        <>
          <option value="">{placeholder}</option>
          {children}
        </>
      )}
    </FieldControl>
  );
});
