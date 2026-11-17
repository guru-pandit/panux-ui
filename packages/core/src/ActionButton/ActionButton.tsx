'use client';

import {
  forwardRef,
  useEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type Ref,
} from 'react';
import { announce } from '../announce/announce';
import { getButtonStateProps, shouldBlockClick } from '../buttonState/buttonState';
import { Slot } from '../Slot/Slot';
import { useAction, type ActionState } from '../useAction/useAction';
import { useControllableState } from '../useControllableState/useControllableState';

export type { ActionState };

export interface ActionButtonProps extends ComponentPropsWithoutRef<'button'> {
  /**
   * Called on click, after `onClick` and unless `onClick` called
   * `event.preventDefault()`. May return a promise: while it is pending the
   * button is busy and further clicks are ignored; its settlement moves the
   * state to `success` (resolved) or `error` (rejected or thrown). A handler
   * that returns synchronously leaves the state at `idle` and returns `success`
   * or `error` from an earlier run to `idle`. A rejection is absorbed into the
   * state, never rethrown.
   */
  onAction?: (event: MouseEvent<HTMLElement>) => void | PromiseLike<unknown>;
  /**
   * The displayed lifecycle state, which makes it controlled. It is named
   * `state`, not `value`, because `value` is the native form-submission
   * attribute of a `<button>`. With it set, the displayed state, `data-state`
   * and `aria-busy` always follow the prop; `onAction` still runs and the
   * transitions it causes (and the `resetAfter` return to `idle`) are reported
   * through `onStateChange` without changing what is displayed. A click while
   * an action is still in flight is ignored even if the prop says `idle`.
   * There is no `defaultState`: uncontrolled, the state starts at `idle` and
   * is driven by `onAction`.
   */
  state?: ActionState;
  /**
   * Called with each state the action lifecycle moves to (pending, success,
   * error, and the timed return to idle), in both modes. Not called when you
   * change `state` yourself. If it throws, the error is re-thrown
   * asynchronously (it surfaces as an uncaught error) and the button's
   * lifecycle is not affected.
   */
  onStateChange?: (state: ActionState) => void;
  /**
   * Milliseconds after entering `success` or `error` before returning to
   * `idle`. Only a finite number from just above `0` up to `2147483647` (the
   * largest delay a timer supports) schedules a reset. Omitted, `0`, a
   * negative number, `NaN`, `Infinity` and anything above `2147483647` mean the
   * state stays until the next click that runs `onAction`.
   */
  resetAfter?: number;
  /** Screen-reader message announced politely when the displayed state becomes `pending`. No message when omitted or empty. */
  pendingLabel?: string;
  /** Screen-reader message announced politely when the displayed state becomes `success`. No message when omitted or empty. */
  successLabel?: string;
  /** Screen-reader message announced politely when the displayed state becomes `error`. No message when omitted or empty. */
  errorLabel?: string;
  /**
   * Disables the control. A native button gets the `disabled` attribute and
   * `data-disabled`. With `asChild` the child is usually a link, which has no
   * native disabled state, so it gets `aria-disabled="true"` and
   * `data-disabled`, its click is `preventDefault`-ed, and a development
   * warning is logged: remove `href` from a disabled link, or render a button.
   */
  disabled?: boolean;
  /**
   * Render the single child element in place of the `<button>`, merging this
   * component's props and ref onto it through the shared `Slot`. The child's
   * own `onClick` runs before this component's click handling; it cannot be
   * stopped by the pending or disabled guard, which only prevents the default
   * action and skips `onAction`.
   */
  asChild?: boolean;
}

/** The message for a displayed state. A `switch`, never an object lookup: an unknown state such as `'constructor'` yields nothing. */
function labelFor(
  state: ActionState,
  labels: { pendingLabel?: string; successLabel?: string; errorLabel?: string },
): string | undefined {
  switch (state) {
    case 'pending':
      return labels.pendingLabel;
    case 'success':
      return labels.successLabel;
    case 'error':
      return labels.errorLabel;
    default:
      return undefined;
  }
}

/**
 * A headless button that owns the lifecycle of an async action: `idle ->
 * pending -> success | error`. It renders a `<button>` (or its single child
 * with `asChild`), sets no `type` and renders no spinner or icon layers, so
 * `children` pass through unchanged and a styled component draws the states
 * from `data-state`.
 *
 * The state is exposed as `data-state` (always one of `idle`, `pending`,
 * `success`, `error`) and `data-disabled`. The displayed state is the `state`
 * prop when given; uncontrolled it is `idle` on the server and on the first
 * render, then follows `onAction`. While pending the control sets
 * `aria-busy="true"` and `aria-disabled="true"` and never the native
 * `disabled` attribute, so focus stays on it. A click while pending is
 * `preventDefault`-ed (an implicit form submit or link navigation does not
 * happen twice) and calls neither `onClick` nor `onAction`; this also holds
 * while an action is in flight but a controlled `state` still displays another
 * state. With `asChild` the child's own `onClick` still runs; only the default
 * action and `onAction` are blocked. Otherwise `onClick` runs first and a
 * `preventDefault` there skips `onAction`. The lifecycle attributes are
 * applied after the rest props, so a consumer cannot override `data-state`,
 * `data-disabled`, or `aria-busy` and `aria-disabled` while they apply (a
 * `data-disabled` on a control that is not disabled is removed).
 *
 * It announces nothing by itself: a polite message is spoken through
 * `announce()` only when the displayed state changes to `pending`, `success`
 * or `error` and the matching `pendingLabel`, `successLabel` or `errorLabel`
 * is a non-empty string. There are no built-in strings, and the first render
 * never announces. A message already scheduled when the component unmounts is
 * still spoken, but nothing new is announced afterwards.
 *
 * The ref is the DOM node: an `HTMLButtonElement`, or the `asChild` element.
 */
export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(function ActionButton(
  {
    onAction,
    state: stateProp,
    onStateChange,
    resetAfter,
    pendingLabel,
    successLabel,
    errorLabel,
    disabled,
    asChild,
    onClick,
    children,
    ...rest
  },
  ref,
) {
  const [displayed, setDisplayed] = useControllableState<ActionState>({
    value: stateProp,
    defaultValue: 'idle',
    onChange: onStateChange,
    name: 'ActionButton',
  });

  const { run, state: runState } = useAction<[MouseEvent<HTMLElement>]>(
    (event) => onAction?.(event) as void | PromiseLike<void>,
    { resetAfter, onStateChange: setDisplayed },
  );

  // Announce when the displayed state changes, never on mount. The ref holds
  // the last state seen, so a double-invoked effect (StrictMode) finds it
  // unchanged the second time and stays silent. A label-only change keeps the
  // effect from announcing too: the displayed state is unchanged. The labels
  // are read in the effect (not stashed in a ref during render).
  const seenRef = useRef<ActionState>(displayed);
  useEffect(() => {
    if (seenRef.current === displayed) return;
    seenRef.current = displayed;
    const message = labelFor(displayed, { pendingLabel, successLabel, errorLabel });
    if (message) announce(message, { politeness: 'polite' });
  }, [displayed, pendingLabel, successLabel, errorLabel]);

  const pending = displayed === 'pending';
  const { props: buttonState, disabledLink } = getButtonStateProps({ disabled, asChild, pending });
  // The displayed state can say `idle` (controlled) while an action is still
  // in flight, so the click guard also looks at the hook's own state.
  const blocked = pending || runState === 'pending';

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (shouldBlockClick(event, { pending: blocked, disabledLink })) return;
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (onAction) void run(event);
  };

  // Applied after the rest props, so a consumer cannot override them.
  const lifecycle = { 'data-state': displayed, ...buttonState };

  if (asChild) {
    return (
      <Slot ref={ref as Ref<HTMLElement>} {...rest} {...lifecycle} onClick={handleClick}>
        {children}
      </Slot>
    );
  }

  return (
    <button ref={ref} {...rest} {...lifecycle} onClick={handleClick}>
      {children}
    </button>
  );
});
