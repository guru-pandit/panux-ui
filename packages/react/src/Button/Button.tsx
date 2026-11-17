import { ActionButton } from '@panux-ui/core/action-button';
import { getButtonStateProps, shouldBlockClick } from '@panux-ui/core/button-state';
import { Slot } from '@panux-ui/core/slot';
import { forwardRef, type ComponentPropsWithoutRef, type MouseEvent, type Ref } from 'react';
import { cx } from '../styles/cx';
import { buttonLabel, buttonRecipe, buttonRing, buttonStack, buttonStatus } from './Button.css';

// `disabled` is re-declared below with its own JSDoc (and asChild semantics), so
// it is omitted from the native props; the docgen props table reads that entry.
export type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'disabled'> & {
  /**
   * Visual weight. Solid is a filled button in the color scheme's solid color
   * and its text color. Subtle is the scheme's light background with default
   * text. Outline is a transparent button with a border and text in the
   * scheme color, and ghost is the same without the border. Hover fills
   * outline and ghost with the scheme's light background, and solid gets an
   * inset ring in its text color with no change of fill.
   * @default 'solid'
   */
  variant?: 'solid' | 'subtle' | 'outline' | 'ghost';
  /**
   * Control height, padding, gap, type size and icon size. The height reads
   * the density-aware control height token and never falls under the minimum
   * target size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Semantic color. It paints the fill of solid, the light background of
   * subtle, and the text and border of outline and ghost. Neutral uses the
   * default text color for outline and ghost.
   * @default 'accent'
   */
  colorScheme?: 'accent' | 'neutral' | 'danger' | 'success' | 'warning';
  /**
   * Corner radius, read from the radius tokens.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  /**
   * Render the single child element in place of the button, merging this
   * component's props and ref onto it. With asChild the lifecycle layers are
   * not drawn (a child element cannot receive them), but data-state and
   * aria-busy are still set.
   */
  asChild?: boolean;
  /**
   * Called on click, after onClick and unless onClick called
   * event.preventDefault(). May return a promise: while it is pending the
   * button is busy and further clicks are ignored, and its settlement moves
   * the state to success (resolved) or error (rejected or thrown). Setting it
   * switches the button to its lifecycle form, which draws a status layer per
   * state.
   */
  onAction?: (event: MouseEvent<HTMLElement>) => void | PromiseLike<unknown>;
  /**
   * The displayed lifecycle state, which makes the button controlled. It is
   * named state, not value, because value is the native form attribute of a
   * button. Setting it also switches the button to its lifecycle form.
   * Uncontrolled, the state starts at idle and follows onAction. A click
   * while an action is still in flight is ignored even if this says idle.
   */
  state?: 'idle' | 'pending' | 'success' | 'error';
  /**
   * Called with each state the action lifecycle moves to (pending, success,
   * error, and the timed return to idle), in both modes. Not called when you
   * change `state` yourself.
   */
  onStateChange?: (state: 'idle' | 'pending' | 'success' | 'error') => void;
  /**
   * Milliseconds after success or error before returning to idle. Zero, a
   * negative number, NaN, Infinity and anything above 2147483647 keep the
   * state until the next click that runs onAction.
   * @default 2000
   */
  resetAfter?: number;
  /**
   * Text shown in the pending layer, and announced politely to screen readers
   * when the button becomes pending. Nothing is announced when it is omitted.
   */
  pendingLabel?: string;
  /**
   * Text shown in the success layer, and announced politely when the button
   * becomes success. Nothing is announced when it is omitted.
   */
  successLabel?: string;
  /**
   * Text shown in the error layer, and announced politely when the button
   * becomes error. Nothing is announced when it is omitted.
   */
  errorLabel?: string;
  /**
   * Disables the button. A native button gets the disabled attribute and
   * data-disabled. With asChild the child is usually a link, which has no
   * native disabled state, so it gets aria-disabled and data-disabled, its
   * click is prevented, and a development warning is logged.
   */
  disabled?: boolean;
};

const ICON_ONLY_ATTRIBUTE = 'data-panux-icon-only';

const iconProps = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

function CheckIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 8.5l3.5 3.5L13 4.5" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

/**
 * The error glyph of an icon-only button: a short vertical stroke over a dot
 * (an exclamation mark), drawn in the same stroke style as the check and the
 * cross. An icon-only button has no label text to say what failed, so its error
 * layer needs a shape that reads differently from the cross of a plain button.
 */
function ExclamationIcon() {
  return (
    <svg {...iconProps}>
      <path d="M8 3v6.5M8 13h.01" />
    </svg>
  );
}

/**
 * An action button: a native button with variant, size, colorScheme and radius
 * axes, a lifecycle for async actions, and token-driven styling.
 *
 * With neither onAction nor state it renders the plain element (or the child
 * with asChild), so a Server Component can render it. With either it renders
 * ActionButton from @panux-ui/core and draws the lifecycle as a grid of layers
 * in one cell: the label (the children) plus an aria-hidden status layer per
 * state (a ring for pending, a check for success, a cross for error, each with
 * its optional label; an icon-only button, which is how IconButton renders it,
 * draws an exclamation mark for error instead of the cross and no label), so the width is that of the widest layer and the button
 * never jumps. Outside idle the children layer is faded, not hidden, so the
 * accessible name stays the same. State is never carried by color alone.
 *
 * The hit area is the visual box: its height has a minimum of the target-size
 * token. Pending sets aria-busy and aria-disabled and never the native
 * disabled attribute, so focus stays on the button, and a click while pending
 * is ignored. Icons are ordinary children, sized by the icon-size variable.
 * There is no as prop and no startIcon or endIcon prop. Once a button has
 * mounted in one form it remounts if it moves to the other, so keep onAction
 * or state set for the life of the element. Moving between having neither and
 * having either remounts the button (and loses focus); toggling one while the
 * other stays set does not.
 *
 * The component-tier CSS variables are --panux-button-bg, -bg-hover, -fg,
 * -border-color, -radius, -height, -padding-inline, -gap, -font-size,
 * -font-weight and -icon-size (see Button.css.ts).
 *
 * The public unions above are hand-declared, not derived via RecipeVariants of
 * buttonRecipe (see Button.css.ts): every derived shape was verified to break
 * react-docgen-typescript's prop extraction.
 *
 * @dataAttribute data-state idle|pending|success|error The action lifecycle state; always present. It is idle when the button is uncontrolled (on the server and on the first render), otherwise the state prop.
 * @dataAttribute data-disabled Present, with an empty value, when the button is disabled.
 * @keyboard Enter => Activates the button, running onClick and then onAction.
 * @keyboard Space => Activates the button on key release, running onClick and then onAction.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant,
    size,
    colorScheme,
    radius,
    asChild,
    onAction,
    state,
    onStateChange,
    resetAfter = 2000,
    pendingLabel,
    successLabel,
    errorLabel,
    disabled,
    type,
    className,
    onClick,
    children,
    ...restWithInternal
  },
  ref,
) {
  // The internal icon-only marker: IconButton sets it (the reserved
  // `data-panux-*` namespace, so it is not part of the public props or the
  // generated docs) and Button consumes it here, so it never reaches the DOM.
  // An icon-only button draws only the glyph in each status layer: its label
  // text would otherwise sit visibly beside an aria-label that differs from it
  // (WCAG 2.5.3 Label in Name). The label props still drive the announcements.
  // Its error layer draws an exclamation mark, not the cross, so the failure
  // reads as a distinct shape without any text.
  const { [ICON_ONLY_ATTRIBUTE]: iconOnly, ...rest } =
    restWithInternal as typeof restWithInternal & {
      [ICON_ONLY_ATTRIBUTE]?: unknown;
    };
  const showStatusLabels = iconOnly === undefined;
  const recipeClassName = cx(buttonRecipe({ variant, size, colorScheme, radius }), className);
  // A native button defaults to type="submit", which surprises in a form. The
  // child of asChild is not necessarily a button, so it gets no default.
  const resolvedType = asChild ? type : (type ?? 'button');

  if (onAction !== undefined || state !== undefined) {
    return (
      <ActionButton
        {...rest}
        ref={ref}
        className={recipeClassName}
        type={resolvedType}
        disabled={disabled}
        asChild={asChild}
        onClick={onClick}
        onAction={onAction}
        state={state}
        onStateChange={onStateChange}
        resetAfter={resetAfter}
        pendingLabel={pendingLabel}
        successLabel={successLabel}
        errorLabel={errorLabel}
      >
        {asChild ? (
          children
        ) : (
          <span className={buttonStack}>
            <span className={buttonLabel}>{children}</span>
            <span className={buttonStatus.pending} aria-hidden="true">
              <span className={buttonRing} />
              {showStatusLabels ? pendingLabel : null}
            </span>
            <span className={buttonStatus.success} aria-hidden="true">
              <CheckIcon />
              {showStatusLabels ? successLabel : null}
            </span>
            <span className={buttonStatus.error} aria-hidden="true">
              {showStatusLabels ? <CrossIcon /> : <ExclamationIcon />}
              {showStatusLabels ? errorLabel : null}
            </span>
          </span>
        )}
      </ActionButton>
    );
  }

  // The plain path. The disabled and busy attributes come from the same
  // server-safe core function ActionButton uses (not from the client
  // ActionButton itself, which this path must not import), so the two paths
  // cannot drift. Button owns data-state and data-disabled: both are written
  // after the rest props, so a consumer's own never survives (aria-disabled is
  // only written for a disabled asChild link, and a consumer's own passes
  // through otherwise). `data-disabled` is its own JSX attribute (not only part of
  // the spread) so the spec generator's emitted-attribute scan sees it.
  // Button.test.tsx pins both paths to the same attributes.
  const {
    props: { 'data-disabled': dataDisabled, ...buttonState },
    disabledLink,
  } = getButtonStateProps({ disabled, asChild });
  const handleClick = disabledLink
    ? (event: MouseEvent<HTMLButtonElement>) => {
        shouldBlockClick(event, { disabledLink });
      }
    : onClick;

  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      {...rest}
      ref={ref as Ref<HTMLButtonElement> & Ref<HTMLElement>}
      className={recipeClassName}
      type={resolvedType}
      onClick={handleClick}
      data-state="idle"
      data-disabled={dataDisabled}
      {...buttonState}
    >
      {children}
    </Comp>
  );
});
