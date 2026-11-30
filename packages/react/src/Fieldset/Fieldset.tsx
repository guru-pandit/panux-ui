import {
  FieldsetDescription as CoreFieldsetDescription,
  FieldsetError as CoreFieldsetError,
  FieldsetLegend as CoreFieldsetLegend,
  FieldsetRoot as CoreFieldsetRoot,
} from '@panux-ui/core/field';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { cx } from '../styles/cx';
import {
  fieldsetDescription,
  fieldsetError,
  fieldsetLegend,
  fieldsetRecipe,
} from './Fieldset.css';

export type FieldsetRootProps = ComponentPropsWithoutRef<'fieldset'> & {
  /**
   * Disables every control inside, through context and, for a native fieldset,
   * through the browser too. A Fieldset inside a disabled Fieldset is disabled as
   * well. A control inside the legend is exempt, as in HTML. Set it here, not on
   * the Fields: the state reaches the legend, description and error as well.
   */
  disabled?: boolean;
  /**
   * Marks the group invalid: the group gets data-invalid and Fieldset.Error
   * renders. It is a plain flag. A Fieldset runs no validation of its own and sets
   * no aria-invalid, because a group is not an input.
   */
  invalid?: boolean;
  /**
   * Render the single child element in place of the fieldset. The group state still
   * reaches the controls through context, but the child gets no implicit group role
   * from a legend: give it role="group". A Fieldset.Legend still names the group,
   * through an aria-labelledby that appears after hydration.
   */
  asChild?: boolean;
};

export type FieldsetLegendProps = ComponentPropsWithoutRef<'legend'> & {
  /** Render the single child element in place of the legend. */
  asChild?: boolean;
};

export type FieldsetDescriptionProps = ComponentPropsWithoutRef<'div'> & {
  /** Render the single child element in place of the div. */
  asChild?: boolean;
};

export type FieldsetErrorProps = ComponentPropsWithoutRef<'div'> & {
  /** Render the single child element in place of the div. */
  asChild?: boolean;
};

/**
 * Groups related fields under one name. It renders a fieldset (or its single child
 * with asChild), so the legend names the group natively, and carries data-disabled
 * and data-invalid, exactly these two: a group is not an input, so it has no
 * required, read-only or validating state. Use it as Fieldset.Root with
 * Fieldset.Legend, Fieldset.Description, Fieldset.Error and the Fields.
 *
 * It is server-safe: it renders the headless fieldset root from @panux-ui/core,
 * which carries the state wiring and the context, and adds only a class. The
 * group's aria-describedby (the description, then the error) appears after
 * hydration, a documented gap shared with Field; the legend names the group in the
 * server HTML. A disabled Fieldset disables every Field and control inside it
 * (the browser does it natively and the Fields read it from context), and a
 * Fieldset inside a disabled Fieldset is disabled too. There is no aria-invalid on
 * the group. It has no variant, size, colorScheme or radius: restyle it with the
 * CSS variables --panux-fieldset-gap, -padding, -legend-color, -legend-font-size
 * and -error-color, or with a className.
 *
 * @dataAttribute data-disabled Present, with an empty value, when the group is disabled, its own or its surrounding Fieldset's.
 * @dataAttribute data-invalid Present, with an empty value, when the group is invalid.
 */
export const FieldsetRoot = forwardRef<HTMLFieldSetElement, FieldsetRootProps>(
  function FieldsetRoot({ asChild, className, ...rest }, ref) {
    return (
      <CoreFieldsetRoot
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(fieldsetRecipe(), className)}
      />
    );
  },
);

/**
 * The name of the group, in a legend. It must be inside Fieldset.Root, otherwise it
 * throws. Controls inside it are exempt from the group's disabled state, as in
 * HTML, but only for a real legend element: with asChild the exemption applies
 * only when the child is itself a legend. Render one legend per group. Its id is
 * the group's.
 */
export const FieldsetLegend = forwardRef<HTMLLegendElement, FieldsetLegendProps>(
  function FieldsetLegend({ asChild, className, ...rest }, ref) {
    return (
      <CoreFieldsetLegend
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(fieldsetLegend, className)}
      />
    );
  },
);

/**
 * Help text for the whole group, in a div. It must be inside Fieldset.Root,
 * otherwise it throws. The group's aria-describedby lists it, once the Fieldset has
 * hydrated. Its id is the group's.
 */
export const FieldsetDescription = forwardRef<HTMLDivElement, FieldsetDescriptionProps>(
  function FieldsetDescription({ asChild, className, ...rest }, ref) {
    return (
      <CoreFieldsetDescription
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(fieldsetDescription, className)}
      />
    );
  },
);

/**
 * The error message of the group, in a div. It renders nothing unless the
 * Fieldset is invalid, and it must be inside Fieldset.Root, otherwise it throws.
 * It is marked by a small triangle drawn with CSS, never a character, so the
 * error does not rest on colour alone; do not put an icon in its children. It is
 * not a live region. Its id is the group's, and the group's aria-describedby
 * lists it while it shows.
 */
export const FieldsetError = forwardRef<HTMLDivElement, FieldsetErrorProps>(
  function FieldsetError({ asChild, className, ...rest }, ref) {
    return (
      <CoreFieldsetError
        ref={ref}
        {...rest}
        asChild={asChild}
        className={cx(fieldsetError, className)}
      />
    );
  },
);

// The compound namespace, so the parts read as Fieldset.Root, Fieldset.Legend,
// Fieldset.Description and Fieldset.Error. A plain object, not a component: there
// is no bare Fieldset element to render. Deliberately a line comment, not a JSDoc
// block: react-docgen-typescript turns a documented export into a props-table
// entry, and this object must not get one.
export const Fieldset = {
  Root: FieldsetRoot,
  Legend: FieldsetLegend,
  Description: FieldsetDescription,
  Error: FieldsetError,
};
