import {
  FieldDescription as CoreFieldDescription,
  FieldError as CoreFieldError,
  FieldLabel as CoreFieldLabel,
  FieldRoot as CoreFieldRoot,
  type FieldValidator,
} from '@panux-ui/core/field';
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { cx } from '../styles/cx';
import {
  FIELD_DEFAULTS,
  fieldDescription,
  fieldError,
  fieldLabel,
  fieldLabelIndicator,
  fieldLabelText,
  fieldRecipe,
} from './Field.css';

export type FieldRootProps = ComponentPropsWithoutRef<'div'> & {
  /**
   * Where the label sits relative to the control. Stacked puts the label above
   * the control. Floating rests the label inside the control like a placeholder
   * and floats it to the top edge when the control is focused or filled. Inline
   * puts the label in a column beside the control and stacks it below a container
   * width of 28rem. Inside keeps a compact label always at the top of the box.
   * The order of the parts in the DOM is the same for all four. Floating and
   * inside are for short labels: they stay on one line and end in an ellipsis,
   * while the full text remains the accessible name.
   * @default 'stacked'
   */
  labelPlacement?: 'stacked' | 'floating' | 'inline' | 'inside';
  /**
   * Whether the field shows as invalid. Passing it makes invalid controlled: the
   * displayed state always follows the prop, and the validation engine reports
   * what it found through onInvalidChange without changing what is displayed.
   * There is no defaultInvalid: uncontrolled, the validator and the browser's
   * constraint validation drive it.
   */
  invalid?: boolean;
  /**
   * Called when validation finds a state different from the one the field has:
   * uncontrolled, when the field moves into or out of the invalid state;
   * controlled, on every run that disagrees with the invalid prop.
   */
  onInvalidChange?: (invalid: boolean) => void;
  /**
   * Validates the control's value. A non-empty string is the error message and
   * means invalid; null, undefined and an empty string mean valid. It may return
   * a promise, and its signal is aborted when a newer run starts. It is skipped
   * for a disabled or read-only control and for a control the browser already
   * finds invalid. A validator that throws is discarded without marking the
   * field invalid.
   */
  validate?: FieldValidator;
  /**
   * When validation runs: on blur (default), on every change, or only when the
   * form is submitted. Once a field shows invalid it re-validates on every change
   * whatever this is, and a form submit always validates.
   * @default 'blur'
   */
  validateOn?: 'blur' | 'change' | 'submit';
  /**
   * Disables the control. A surrounding Fieldset that is disabled disables it
   * too. Set it here, not on the control: the Field's state reaches the label,
   * description and error as well.
   */
  disabled?: boolean;
  /** Marks the control required (the native required attribute and data-required). Set it here, not on the control. */
  required?: boolean;
  /** Makes the control read-only (the native readOnly attribute and data-readonly). Set it here, not on the control. */
  readOnly?: boolean;
  /** Render the single child element in place of the div, merging this component's props and ref onto it. */
  asChild?: boolean;
};

export type FieldLabelProps = ComponentPropsWithoutRef<'label'> & {
  /**
   * The marker drawn after the label text when the Field is required. The default
   * is an aria-hidden asterisk; null (or false) removes it, and any other node
   * replaces it. It is always wrapped in an aria-hidden element and shown only
   * while the Field is required, by CSS, so a required Field is announced by the
   * control's native required attribute and never twice. It is not rendered with
   * asChild, where the child owns its content.
   * @default '*'
   */
  requiredIndicator?: ReactNode;
  /**
   * Render the single child element in place of the label. The child owns its own
   * content, so the label text is not wrapped for ellipsis and there is no required
   * marker. A child that is not a native label cannot label the control through its
   * for attribute, so the control gets aria-labelledby pointing at it instead, but
   * only after hydration: the server HTML and a page without JavaScript leave that
   * control unnamed. Prefer a label child, which is named from the first byte of HTML.
   */
  asChild?: boolean;
};

export type FieldDescriptionProps = ComponentPropsWithoutRef<'div'> & {
  /** Render the single child element in place of the div. */
  asChild?: boolean;
};

export type FieldErrorProps = ComponentPropsWithoutRef<'div'> & {
  /** Render the single child element in place of the div. */
  asChild?: boolean;
};

/**
 * Owns one form field: the ids that tie its label, description, error and control
 * together, the invalid, validating, required, disabled and read-only state, the
 * validation engine, and where the label sits. It renders a div (or its single child
 * with asChild) carrying the state data attributes and data-label-placement, and
 * positions the label in one of four ways with CSS alone, so the order of the parts
 * in the DOM never changes. Use it as Field.Root with Field.Label, Field.Description,
 * Field.Error and one control (an Input, say).
 *
 * It is server-safe: it renders the headless field root from @panux-ui/core, which
 * carries the state wiring and the context, and adds only a class and an attribute.
 * The label's for attribute is in the server HTML; the control's aria-describedby
 * appears after hydration (a documented gap, see the accessibility notes). State
 * belongs on the Field: disabled, required and readOnly set here reach every part.
 * There is no orientation prop: inline is a label placement. An inline Field is a
 * size container (it stacks its label above the control when it is narrow), so it
 * takes its width from its parent and not from its content: in a place that sizes
 * to content (a flex row item without flex: 1, an inline grid or a content-sized
 * grid track, an inline-block, a float, an absolutely positioned box) it collapses,
 * so give an inline Field a definite width or flex: 1.
 *
 * The floating label needs nothing from the control but its placeholder: a Field
 * decides whether the control is empty with the CSS :placeholder-shown state, so a
 * control with an empty placeholder, a date or time input, or a browser without
 * :has all show the floated label, which never overlaps text. The Input always
 * renders a placeholder (a single space when you pass none), so that detection
 * works on its own. The component-tier CSS variables are --panux-field-gap,
 * -label-inline-size (not set by the Field: set it once on a wrapper to align the
 * labels of several inline Fields, default 30%), -label-color, -description-color,
 * -error-color and -label-bg (the opaque band behind a floating or inside label
 * over a Textarea; set it when the field sits on a surface other than the page).
 *
 * @dataAttribute data-invalid Present, with an empty value, when the field is invalid.
 * @dataAttribute data-validating Present, with an empty value, while an asynchronous validator is running.
 * @dataAttribute data-required Present, with an empty value, when the field is required.
 * @dataAttribute data-disabled Present, with an empty value, when the field is disabled, its own or its Fieldset's.
 * @dataAttribute data-readonly Present, with an empty value, when the field is read-only.
 * @dataAttribute data-label-placement Always present: stacked, floating, inline or inside, the resolved label placement.
 */
export const FieldRoot = forwardRef<HTMLDivElement, FieldRootProps>(function FieldRoot(
  { labelPlacement, asChild, className, ...rest },
  ref,
) {
  return (
    <CoreFieldRoot
      ref={ref}
      {...rest}
      asChild={asChild}
      className={cx(fieldRecipe({ labelPlacement }), className)}
      data-label-placement={labelPlacement ?? FIELD_DEFAULTS.labelPlacement}
    />
  );
});

/**
 * The visible name of the field's control. It renders a label whose for attribute is
 * the control's id, computed during render, and must be inside Field.Root, otherwise
 * it throws. When the Field is required it draws a marker after the text, an
 * aria-hidden asterisk by default (set requiredIndicator to change or remove it); the
 * marker is shown by CSS from the label's own data-required attribute, so this part
 * stays server-safe with no hook. The text is wrapped in a span so a floating or
 * inside label can end in an ellipsis; with asChild the child owns its content and
 * neither the span nor the marker is rendered. Its id and for are the Field's.
 */
export const FieldLabel = forwardRef<HTMLLabelElement, FieldLabelProps>(function FieldLabel(
  { asChild, children, className, requiredIndicator, ...rest },
  ref,
) {
  const indicator = requiredIndicator === undefined ? '*' : requiredIndicator;
  return (
    <CoreFieldLabel ref={ref} {...rest} asChild={asChild} className={cx(fieldLabel, className)}>
      {asChild ? (
        children
      ) : (
        <>
          <span className={fieldLabelText}>{children}</span>
          {indicator === null || indicator === false ? null : (
            <span aria-hidden="true" className={fieldLabelIndicator}>
              {indicator}
            </span>
          )}
        </>
      )}
    </CoreFieldLabel>
  );
});

/**
 * Help text for the control, in a div below it (in the control's column for an inline
 * Field). It must be inside Field.Root, otherwise it throws. The control's
 * aria-describedby lists it after the consumer's own ids, once the Field has
 * hydrated. Its id is the Field's.
 */
export const FieldDescription = forwardRef<HTMLDivElement, FieldDescriptionProps>(
  function FieldDescription({ asChild, className, ...rest }, ref) {
    return (
      <CoreFieldDescription
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(fieldDescription, className)}
      />
    );
  },
);

/**
 * The error message of the field, in a div below the control. It renders nothing
 * unless the field is invalid and a message resolves: its own children first, then the
 * validator's message, then the browser's. It must be inside Field.Root, otherwise it
 * throws. It is marked by a small triangle drawn with CSS, never a character, so the
 * error does not rest on colour alone. Do not put an icon or other text in its
 * children to decorate it: children win the message precedence, so they replace the
 * validator's message.
 */
export const FieldError = forwardRef<HTMLDivElement, FieldErrorProps>(function FieldError(
  { asChild, className, ...rest },
  ref,
) {
  return (
    <CoreFieldError ref={ref} {...rest} asChild={asChild} className={cx(fieldError, className)} />
  );
});

// The compound namespace, so the parts read as Field.Root, Field.Label,
// Field.Description and Field.Error. A plain object, not a component: there is no
// bare Field element to render. Deliberately a line comment, not a JSDoc block:
// react-docgen-typescript turns a documented export into a props-table entry, and
// this object must not get one (its parts are keyed by their own named exports above).
export const Field = {
  Root: FieldRoot,
  Label: FieldLabel,
  Description: FieldDescription,
  Error: FieldError,
};
