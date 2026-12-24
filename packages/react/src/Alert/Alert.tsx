import { Slot } from '@panux-ui/core/slot';
import { warnOnce } from '@panux-ui/core/warn';
import {
  cloneElement,
  forwardRef,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { CloseGlyph } from '../styles/closeGlyph';
import { cx } from '../styles/cx';
import { StatusGlyph } from '../styles/statusGlyphs';
import { STATUSES, type Status } from '../styles/statusScheme';
import { wireChildren } from '../styles/wireChildren';
import {
  ALERT_DEFAULTS,
  alertCloseStyle,
  alertDescriptionStyle,
  alertIconStyle,
  alertRootRecipe,
  alertTitleStyle,
} from './Alert.css';

export type AlertRootProps = ComponentPropsWithoutRef<'div'> & {
  /**
   * What the message is about. It picks the colours, the default glyph of Alert.Icon and
   * the data-status attribute. Each status has its own glyph shape, so the status never
   * depends on colour alone. An unknown value is treated as info and logs one
   * development warning.
   * @default 'info'
   */
  status?: 'info' | 'success' | 'warning' | 'error';
  /**
   * Visual weight. Subtle (the default) is a tinted fill with the normal text colour and
   * a coloured glyph. Solid is the strong status colour with contrasting text. Outline is
   * a transparent fill with a status border and status text. Every variant keeps the
   * border box, so switching variant never reflows text, and every variant keeps a
   * visible edge under forced colours.
   * @default 'subtle'
   */
  variant?: 'subtle' | 'solid' | 'outline';
  /**
   * Size step: the padding, the gap, the font size and the glyph together.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Corner radius.
   * @default 'md'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg';
  /**
   * Render onto the single child instead of Alert.Root's own div element, for example a
   * section. The child owns its children, so the Root does not hand its status to an
   * Alert.Icon: set the status prop of the Icon yourself.
   */
  asChild?: boolean;
};

export type AlertIconProps = ComponentPropsWithoutRef<'span'> & {
  /**
   * The status whose glyph is drawn when the Icon has no children. A direct child of
   * Alert.Root (or of one Fragment inside it) receives the Root's status, so you rarely
   * set this yourself: set it for an Icon nested in another element, or used outside a
   * Root. An unknown value draws the info glyph.
   * @default 'info'
   */
  status?: 'info' | 'success' | 'warning' | 'error';
  /**
   * Render onto the single child instead of Alert.Icon's own span element. The built-in
   * glyph is then not drawn: the child is the icon.
   */
  asChild?: boolean;
};

export type AlertTitleProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Alert.Title's own div element, for example a heading. */
  asChild?: boolean;
};

export type AlertDescriptionProps = ComponentPropsWithoutRef<'div'> & {
  /** Render onto the single child instead of Alert.Description's own div element. */
  asChild?: boolean;
};

export type AlertCloseButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'aria-label'> & {
  /**
   * The accessible name of the button, for example "Dismiss". Required, with no default:
   * the library holds no message table, so the text comes from the caller. An empty label
   * logs a development warning.
   */
  label: string;
  /**
   * Called synchronously when the button is activated, after `onClick` and unless that
   * called `preventDefault`. Remove the Alert from your own state here. There is no async
   * lifecycle and no focus move in this version: move focus yourself if the Alert held it.
   */
  onDismiss?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Render onto the single child instead of Alert.CloseButton's own button element. The
   * built-in X is then not drawn: the child is the button.
   */
  asChild?: boolean;
};

/** Whether a child is something to draw: React drops null, undefined and booleans, and an empty string is no content. */
function hasContent(children: ReactNode): boolean {
  return !(children == null || typeof children === 'boolean' || children === '');
}

function isStatus(value: unknown): value is Status {
  return (STATUSES as readonly unknown[]).includes(value);
}

// Clones each direct Alert.Icon (through the shared one-level walk) that has no status of its own with the
// Root's status. The Root has no context, so it is server-safe; an Icon nested deeper keeps the info
// default unless it is given a status.
function wireIcons(children: ReactNode, status: Status): ReactNode {
  return wireChildren(children, (child) => {
    if (child.type !== AlertIcon) return child;
    const element = child as ReactElement<{ status?: unknown }>;
    return element.props.status === undefined ? cloneElement(element, { status }) : element;
  });
}

// The public unions in AlertRootProps are hand-declared, not derived via RecipeVariants
// of the recipe (see Alert.css.ts): every derived shape was verified to break
// react-docgen-typescript's prop extraction.
/**
 * An inline message about the state of a page or a task: a div element that owns every
 * visual axis and the component-tier CSS variables its parts read. Use it as Alert.Root,
 * with Alert.Icon, Alert.Title and Alert.Description inside and, when the Alert can be
 * dismissed, Alert.CloseButton. Every part is optional.
 *
 * An Alert carries no live-region role by default, so nothing is announced when it
 * mounts: it is content, read in order like any other. For an urgent message that is
 * inserted after the page has loaded, such as a failed save, pass role="alert" yourself
 * (assertive) or role="status" (polite), or render the text through the Announce
 * component. A role you pass is forwarded as it is.
 *
 * Alert is presentational: it has no context, no state and no hook, so no part needs a
 * client directive of its own and a Server Component can import the subpath and render it,
 * including with asChild, because the built entry imports only the hook-free
 * @panux-ui/core/slot and warn subpaths. The Root hands its status to a direct Alert.Icon
 * (or one inside a single Fragment) so the glyph matches. A part used outside a Root
 * degrades to the default look and does not throw. The component-tier CSS variables are
 * listed below, plus the four status variables -status-solid, -status-on-solid,
 * -status-bg and -status-text that the status assigns and the variant maps. Layout uses
 * logical properties, so it flips in a right-to-left context.
 *
 * @dataAttribute data-status Always present: info, success, warning or error, from the status prop.
 * @cssVariable --panux-alert-bg The background, set by variant.
 * @cssVariable --panux-alert-fg The text colour, set by variant.
 * @cssVariable --panux-alert-border-color The colour of the hairline border, set by variant.
 * @cssVariable --panux-alert-icon-color The colour of the glyph, set by variant.
 * @cssVariable --panux-alert-radius The corner radius, set by radius.
 * @cssVariable --panux-alert-padding-block The block padding, set by size.
 * @cssVariable --panux-alert-padding-inline The inline padding, set by size.
 * @cssVariable --panux-alert-gap The space beside the glyph and the close button, set by size.
 * @cssVariable --panux-alert-font-size The text size, set by size.
 * @cssVariable --panux-alert-icon-size The edge length of the glyph, set by size.
 * @cssVariable --panux-alert-ring The focus-ring colour of the close button, set by variant.
 */
export const AlertRoot = forwardRef<HTMLDivElement, AlertRootProps>(function AlertRoot(
  { asChild, status, variant, size, radius, className, children, ...props },
  ref,
) {
  const known = status === undefined || isStatus(status);
  if (process.env.NODE_ENV !== 'production' && !known) {
    warnOnce(
      'Alert:unknown-status',
      `Alert received status ${JSON.stringify(status)}, which is not one of info, success, warning or error. It is treated as info.`,
    );
  }
  const resolved: Status = isStatus(status) ? status : ALERT_DEFAULTS.status;
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      ref={ref}
      className={cx(alertRootRecipe({ variant, size, radius }), className)}
      {...props}
      data-status={resolved}
    >
      {asChild ? children : wireIcons(children, resolved)}
    </Comp>
  );
});

/**
 * The glyph of the Alert: a span that is hidden from assistive technology (aria-hidden)
 * because the status is also carried in text. With no children it draws the glyph of the
 * status, each with its own shape: an i in a circle, a check, an exclamation in a triangle
 * or a cross; children replace it. Its box is one line of text tall, so the glyph is
 * centred on the first line of the Title. It marks itself with data-panux-alert-icon.
 */
export const AlertIcon = forwardRef<HTMLSpanElement, AlertIconProps>(function AlertIcon(
  { asChild, status, className, children, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'span';
  return (
    <Comp
      ref={ref}
      aria-hidden="true"
      data-panux-alert-icon=""
      className={cx(alertIconStyle, className)}
      {...props}
    >
      {asChild || hasContent(children) ? (
        children
      ) : (
        <StatusGlyph status={isStatus(status) ? status : ALERT_DEFAULTS.status} />
      )}
    </Comp>
  );
});

/**
 * The headline of the Alert: a div element in the semibold weight. It is a plain div, so
 * for a heading in the page outline render it onto one with asChild, for example
 * `<Alert.Title asChild><h3>Saved</h3></Alert.Title>`.
 */
export const AlertTitle = forwardRef<HTMLDivElement, AlertTitleProps>(function AlertTitle(
  { asChild, className, ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  return <Comp ref={ref} className={cx(alertTitleStyle, className)} {...props} />;
});

/** The body text of the Alert: a div element under the Title, in the normal weight. */
export const AlertDescription = forwardRef<HTMLDivElement, AlertDescriptionProps>(
  function AlertDescription({ asChild, className, ...props }, ref) {
    const Comp = asChild ? Slot : 'div';
    return <Comp ref={ref} className={cx(alertDescriptionStyle, className)} {...props} />;
  },
);

/**
 * The dismiss button of an Alert: a button element (type button) that shows the shared X
 * glyph and takes its accessible name from the required label prop. It reaches the
 * pointer-target minimum, so a small Alert does not shrink it. The Alert is stateless:
 * onDismiss tells you to remove it, and you unmount it from your own state.
 *
 * Order on activation: onClick, then (unless it called preventDefault) onDismiss. Focus is
 * not moved. The click handler is attached only when onDismiss or onClick is passed, so a
 * Server Component can render the button as plain markup. It marks itself with
 * data-panux-alert-close and, when disabled, data-disabled.
 *
 * @dataAttribute data-disabled Present, with an empty value, when the button is disabled.
 * @keyboard Tab => Moves focus to the close button, in document order.
 * @keyboard Shift+Tab => Moves focus to the previous focusable element.
 * @keyboard Enter => Dismisses the alert: runs onClick, then onDismiss.
 * @keyboard Space => Dismisses the alert, like Enter.
 */
export const AlertCloseButton = forwardRef<HTMLButtonElement, AlertCloseButtonProps>(
  function AlertCloseButton(
    { asChild, label, onDismiss, onClick, disabled, className, children, ...props },
    ref,
  ) {
    if (
      process.env.NODE_ENV !== 'production' &&
      (typeof label !== 'string' || label.trim() === '')
    ) {
      warnOnce(
        'Alert:close-empty-label',
        'Alert.CloseButton needs a non-empty `label`: it is the only accessible name of the close button. Pass a short description such as label="Dismiss".',
      );
    }
    const Comp = asChild ? Slot : 'button';
    const handleClick =
      onDismiss || onClick
        ? (event: MouseEvent<HTMLButtonElement>) => {
            onClick?.(event);
            if (event.defaultPrevented) return;
            onDismiss?.(event);
          }
        : undefined;
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : 'button'}
        aria-label={label}
        disabled={disabled}
        data-disabled={disabled ? '' : undefined}
        data-panux-alert-close=""
        className={cx(alertCloseStyle, className)}
        onClick={handleClick}
        {...props}
      >
        {asChild ? children : hasContent(children) ? children : <CloseGlyph />}
      </Comp>
    );
  },
);

// The compound namespace, so the parts read as Alert.Root, Alert.Icon, Alert.Title,
// Alert.Description and Alert.CloseButton. A plain object, not a component. Deliberately a
// line comment, not a JSDoc block: react-docgen-typescript turns a documented export into
// a props-table entry.
export const Alert = {
  Root: AlertRoot,
  Icon: AlertIcon,
  Title: AlertTitle,
  Description: AlertDescription,
  CloseButton: AlertCloseButton,
};
