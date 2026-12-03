'use client';

import { FormRoot as CoreFormRoot, useFormContext } from '@panux-ui/core/form';
import { invariant } from '@panux-ui/core/warn';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
// Direct sibling-module imports, NEVER `'../index'`: a barrel import would inline every other component into
// `dist/form.js`. `Button` is bundled here (it is a server entry); the client primitive it renders,
// `@panux-ui/core/action-button`, stays an external reference.
import { Button, type ButtonProps } from '../Button/Button';
import type { FormErrors, FormValidator } from '../Validation/Validation';

/** The lifecycle states of a form: `idle`, `pending`, `success` and `error`. */
type FormState = 'idle' | 'pending' | 'success' | 'error';

/**
 * The props both arms share: the native form props minus `noValidate` (Form owns it) and `action`
 * (typed by each arm). Hand-declared with JSDoc, never re-exported from core, because the props-table
 * generator drops props that are declared in `node_modules`.
 */
type FormBaseProps = Omit<ComponentPropsWithoutRef<'form'>, 'noValidate' | 'action'> & {
  /**
   * The displayed lifecycle state (`idle`, `pending`, `success`, `error`), which makes the form
   * controlled. There is no `defaultState`: uncontrolled, the state starts at `idle`. On the
   * `onAction` arm the transitions `onAction` causes are reported through `onStateChange` and,
   * controlled, do not change what is displayed. On the `action` arm Form only knows that the action
   * is pending (through `useFormStatus`); `success` and `error` can only come from this prop, for
   * example from `useActionState`.
   */
  state?: FormState;
  /** Called with each state the lifecycle moves to, in both modes. Not called when you change `state` yourself. */
  onStateChange?: (state: FormState) => void;
  /**
   * Milliseconds after `success` or `error` before the state returns to `idle` (the `onAction` arm).
   * `0`, a negative number, `NaN` or `Infinity` keep the state until the next submit or a reset. An
   * invalid submit does not start this timer.
   * @default 2000
   */
  resetAfter?: number;
  /** Announced politely once when the state becomes `pending`. No message when omitted or empty. */
  pendingLabel?: string;
  /** Announced politely once when the state becomes `success`. No message when omitted or empty. */
  successLabel?: string;
  /** Announced politely once when the state becomes `error`. No message when omitted or empty. */
  errorLabel?: string;
  /** Announced politely once when a submit is stopped because the form is invalid, and when new `errors` arrive. No message when omitted or empty. */
  invalidLabel?: string;
  /**
   * Messages to show on the fields, by field `name`, for example the map a server returned. It is
   * compared by content, not identity, so a new object with the same entries does nothing; a content
   * change after mount applies every entry, moves focus to the first invalid control and announces
   * `invalidLabel`. An entry goes away when the user changes that field and when a new submit starts,
   * and it is applied again when a submission settles, whatever its outcome. A user reset (the reset
   * button or `form.reset()`) also dismisses them until the next submit settles or the content
   * changes. A name that no Field can show, because none has that `name` or its control is disabled
   * or read-only, is ignored with a development warning and never blocks the form. The key `''` is
   * ignored silently. The messages arrive after hydration, so they are not in the server HTML.
   */
  errors?: Readonly<Record<string, string>>;
  /**
   * Render the single child element (it must render a `<form>`, for example `next/form`) in place of
   * the `<form>`, merging this component's props and ref onto it. With `asChild` the pending bridge
   * for the `action` arm is not rendered. The child's own `method`, `noValidate`, `type` and state
   * attributes override the Form's, so leave them off the child.
   */
  asChild?: boolean;
};

/** The `onAction` arm: a client handler that receives the form data. */
interface FormOnActionProps {
  /**
   * Called when the form is submitted and valid, with exactly one argument: a snapshot `FormData`
   * taken when the submit started, including the submitter's `name` and `value`. This is the shape of
   * a Server Action, so one can be passed as is. While the returned promise is pending the form is
   * busy and further submits are ignored; its settlement moves the state to `success` (resolved) or
   * `error` (rejected or thrown). A synchronous return leaves the state at `idle`. If it resolves
   * with a map of messages by field `name` (a plain object with at least one non-empty string value)
   * the state goes to `idle`, the messages are shown on the fields, focus moves to the first invalid
   * control and `invalidLabel` is announced; any other resolved value is a success. A key that no
   * Field can show is ignored with a development warning and does not block the form. A rejection is
   * absorbed into the state, never rethrown.
   */
  onAction: (formData: FormData) => void | FormErrors | PromiseLike<void | FormErrors>;
  /**
   * Validates the whole form at submit time, in parallel with every Field's own validation, and
   * returns a map of messages by field `name`. A thrown error or a rejection fails open (the form is
   * treated as valid, with a development warning). A key that no Field can show (no Field has that
   * `name`, or its control is disabled or read-only) blocks the submit and warns, because nobody
   * could see it. `schemaFormValidator` builds one from a Standard Schema.
   */
  validate?: FormValidator;
  action?: never;
}

/** The `action` arm: a native URL or a React 19 form action function. */
interface FormActionProps {
  /** A URL, or a function (a Server Action, say) that React 19 runs on submit. Passed through unchanged. */
  action: string | ((formData: FormData) => void | Promise<void>);
  onAction?: never;
  validate?: never;
}

export type FormRootProps = FormBaseProps & (FormOnActionProps | FormActionProps);

/**
 * Props of `Form.Submit`: Button's props without the ones the Form owns (`type`, which is always
 * `submit`, and the lifecycle props `state`, `onStateChange`, `onAction`, `resetAfter`,
 * `pendingLabel`, `successLabel` and `errorLabel`). The variant, size, colorScheme and radius axes,
 * `asChild`, `disabled`, `name`, `value` and `formNoValidate` stay.
 */
export type FormSubmitProps = Omit<
  ButtonProps,
  | 'type'
  | 'state'
  | 'onStateChange'
  | 'onAction'
  | 'resetAfter'
  | 'pendingLabel'
  | 'successLabel'
  | 'errorLabel'
>;

/**
 * A form that owns the submit lifecycle and coordinates its Fields. It renders a `<form>` (or its
 * single child with `asChild`) and, on the `onAction` arm, validates every Field, the native validity
 * of controls outside a Field and the optional form-level `validate` in one pass before it calls
 * `onAction` with the form data. An invalid submit focuses the first invalid control, announces
 * `invalidLabel` once and stops. A valid one follows `idle`, `pending`, then `success` or `error`,
 * announcing the labels you pass and returning to `idle` after `resetAfter`. The `action` arm takes a
 * URL or a function (a Server Action, say), validates the same way and then lets the action run: Form
 * submits the form again from a timer task right after the first submit event has finished, so the
 * action starts a moment after the click, not inside it. Use it as Form.Root with Form.Submit and the
 * Fields. In a Server Component, `Form.Root` and `Form.Submit` are undefined, because `Form` is a
 * client entry and the server sees it as a reference: import the flat `FormRoot` and `FormSubmit`
 * instead, or put the form in a small client component.
 *
 * It renders the headless form root from @panux-ui/core, which carries the lifecycle, the Field
 * registry and the context, and adds nothing visual: it has no variant, size, colorScheme or radius
 * and no CSS variables, so style it with a className. The `onAction` arm renders `noValidate` and
 * defaults `method` to `post`, so a submit before hydration never puts values in the URL; the `action`
 * arm leaves `noValidate` out of the server HTML, so without JavaScript the browser's own validation
 * applies. The server-side behaviour with a Server Action is described by the design and covered by
 * the repository's own tests. `form.submit()` bypasses every handler, so Form does not see it;
 * `requestSubmit()` takes the normal path.
 *
 * @dataAttribute data-state idle|pending|success|error The lifecycle state; always present, idle until a submit.
 * @dataAttribute data-invalid Present, with an empty value, while any Field of the form shows as invalid or an unmapped message blocks the form.
 * @dataAttribute data-validating Present, with an empty value, from the start of a submit until its validation has settled.
 * @keyboard Enter => Submits the form from a text field (native implicit submission), through the same validation as a click.
 */
export const FormRoot = forwardRef<HTMLFormElement, FormRootProps>(function FormRoot(props, ref) {
  return <CoreFormRoot ref={ref} {...props} />;
});

/**
 * The submit button of a form: a Button that is always `type="submit"` and takes its lifecycle state
 * from the surrounding Form.Root, so it shows the pending ring, the success check and the error cross
 * as the form moves through its lifecycle. It draws the glyphs only and passes no label to Button:
 * the Form announces `pendingLabel`, `successLabel` and `errorLabel` once, so the button never repeats
 * them. It must be inside Form.Root, otherwise it throws. It is optional: any submit button works in
 * a Form, this one adds the visuals. It takes Button's variant, size, colorScheme and radius axes,
 * `asChild`, `disabled`, `name`, `value` and `formNoValidate` (a submitter with `formNoValidate`
 * skips the Field and form validators) and inherits Button's defaults. With `asChild` the child's
 * own `type` and state attributes override the Form's, so leave them off the child.
 *
 * @composes button
 * @keyboard Enter => Activates the button and submits the form.
 * @keyboard Space => Activates the button on key release and submits the form.
 */
export const FormSubmit = forwardRef<HTMLButtonElement, FormSubmitProps>(function FormSubmit(
  props,
  ref,
) {
  const form = useFormContext();
  invariant(form, 'Form.Submit must be rendered inside Form.Root');
  // `type` and `state` are not in the public props, but an untyped call site could pass them: they are
  // written after the spread so the Form always wins.
  return <Button {...props} ref={ref} type="submit" state={form.state} />;
});

// The compound namespace, so the parts read as Form.Root and Form.Submit. A plain object, not a
// component: there is no bare Form element to render. Deliberately a line comment, not a JSDoc block:
// react-docgen-typescript turns a documented export into a props-table entry, and this object must
// not get one.
export const Form = {
  Root: FormRoot,
  Submit: FormSubmit,
};
