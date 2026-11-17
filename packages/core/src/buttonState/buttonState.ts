import { warnOnce } from '../warn/warn';

/** Input of {@link getButtonStateProps}. */
export interface ButtonStateOptions {
  /** The consumer's `disabled` prop. */
  disabled?: boolean;
  /** Whether the control renders its single child through `Slot` instead of a `<button>`. */
  asChild?: boolean;
  /** Whether the displayed lifecycle state is `pending`. A plain button passes `false` or omits it. */
  pending?: boolean;
}

/** The attributes {@link getButtonStateProps} owns. Spread them AFTER the consumer's rest props. */
export interface ButtonStateProps {
  /** `true` only for a disabled native element (never with `asChild`); otherwise absent. */
  disabled?: true;
  /** Always present as a key: `''` when disabled, `undefined` otherwise, so a stray consumer `data-disabled` is removed. */
  'data-disabled': '' | undefined;
  /** `true` only while pending; otherwise absent, so a consumer's own `aria-busy` passes through. */
  'aria-busy'?: true;
  /** `true` while pending and for a disabled `asChild` link; otherwise absent, so a consumer's own value passes through. */
  'aria-disabled'?: true;
}

export interface ButtonState {
  props: ButtonStateProps;
  /** `true` for `asChild` with `disabled`: the child is usually a link, which cannot be disabled natively. */
  disabledLink: boolean;
}

/**
 * The disabled and busy attributes of a button, in one place.
 *
 * It exists because two render paths must agree and cannot share a component:
 * the plain `Button` path is server-safe and so cannot import the client
 * `ActionButton`, which in turn owns the lifecycle. Both call this hook-free,
 * React-free function instead, so `data-disabled`, `aria-disabled`,
 * `aria-busy` and the native `disabled` attribute never drift between them.
 *
 * `data-disabled` is `''` when disabled and `undefined` otherwise, and the key
 * is always present: spread the result after the rest props and a consumer's
 * own `data-disabled` never survives on any path. `aria-busy` and
 * `aria-disabled` are only present while they apply, so a consumer's own value
 * passes through when the lifecycle has no opinion. A disabled native element
 * gets the native `disabled` attribute. A disabled `asChild` link gets
 * `aria-disabled="true"` and no native `disabled`, and in development a single
 * warning (one key, shared by both paths) tells the consumer to remove `href`.
 */
export function getButtonStateProps({
  disabled,
  asChild,
  pending,
}: ButtonStateOptions): ButtonState {
  const disabledLink = Boolean(asChild && disabled);

  if (process.env.NODE_ENV !== 'production' && disabledLink) {
    warnOnce(
      'Button:asChild-disabled',
      'Button with `asChild` and `disabled` cannot disable the child natively: it gets aria-disabled and data-disabled and its click is prevented, but it stays focusable. Remove href from a disabled link, or render a native button instead.',
    );
  }

  const props: ButtonStateProps = { 'data-disabled': disabled ? '' : undefined };
  if (disabled && !asChild) props.disabled = true;
  if (pending) props['aria-busy'] = true;
  if (pending || disabledLink) props['aria-disabled'] = true;
  return { props, disabledLink };
}

/**
 * Decides whether a click must be swallowed: while pending, or on a disabled
 * `asChild` link. When it returns `true` it has already called
 * `event.preventDefault()` (so an implicit form submit or a link navigation
 * does not happen) and the caller must run neither `onClick` nor `onAction`.
 */
export function shouldBlockClick(
  event: { preventDefault(): void },
  { pending, disabledLink }: { pending?: boolean; disabledLink?: boolean },
): boolean {
  if (!pending && !disabledLink) return false;
  event.preventDefault();
  return true;
}
