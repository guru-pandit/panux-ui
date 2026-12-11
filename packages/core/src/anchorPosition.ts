import {
  autoUpdate,
  computePosition,
  flip,
  hide,
  offset,
  platform,
  shift,
  size,
  type Middleware,
  type Placement,
} from '@floating-ui/dom';

/**
 * Anchored overlay positioning for Select (and later Popover and Tooltip).
 * A thin wrapper over `@floating-ui/dom`: `computePosition` with the offset,
 * flip, shift, size and hide middleware, kept live by `autoUpdate`. It is a
 * private helper (not a package entry); the entry that uses it keeps
 * `@floating-ui/dom` as an external import, never inlined.
 *
 * Nothing here runs at import time (no `window` or `document` access), and
 * nothing goes through React state: every computed value is written to the
 * content element through the CSSOM (`style.setProperty`, `setAttribute`), so a
 * scroll or resize frame costs no render.
 */

export interface AnchorPositionOptions {
  /** The element the content is anchored to (the Select trigger). */
  trigger: HTMLElement;
  /** The positioned element. It must be mounted; the caller supplies its `position` rules through CSS or leaves them to this function. */
  content: HTMLElement;
  /** Which side of the trigger the content opens on. A collision may flip it. @default 'bottom' */
  side?: 'bottom' | 'top';
  /** Alignment along the trigger's edge, logical: `start` follows the trigger's text direction. @default 'start' */
  align?: 'start' | 'center' | 'end';
  /** Gap in pixels between the trigger and the content. @default 4 */
  sideOffset?: number;
  /** Minimum distance in pixels kept from the viewport edge. @default 8 */
  collisionPadding?: number;
  /** Whether to flip and shift to stay in view. When false the content stays put and may overflow. @default true */
  avoidCollisions?: boolean;
  /** Whether the content is exactly as wide as the trigger (inline `width`). Off, no width is written and the content may be wider. @default false */
  matchTriggerWidth?: boolean;
  /** Prefix of the dynamic CSS variables: `--panux-<prefix>-trigger-width`, `-available-height`, `-available-width`. @default 'select' */
  variablePrefix?: string;
}

/**
 * Starts positioning `content` against `trigger` and returns the cleanup that
 * stops it. Call it from an effect once both elements are mounted. It runs once
 * immediately and again on scroll, resize and layout changes of either element.
 *
 * It writes `position: fixed`, `left`, `top` and a `transform`, the variables
 * `--panux-<prefix>-trigger-width`, `-available-height` and `-available-width`,
 * and `data-side` / `data-align` (the side and alignment actually used after
 * flipping). While the trigger is scrolled out of view the content gets
 * `visibility: hidden`.
 */
export function anchorPosition(options: AnchorPositionOptions): () => void {
  const {
    trigger,
    content,
    side = 'bottom',
    align = 'start',
    sideOffset = 4,
    collisionPadding = 8,
    avoidCollisions = true,
    matchTriggerWidth = false,
    variablePrefix = 'select',
  } = options;

  const placement: Placement = align === 'center' ? side : `${side}-${align === 'end' ? 'end' : 'start'}`;
  const prefix = `--panux-${variablePrefix}`;
  let active = true;

  const middleware: Middleware[] = [offset(sideOffset)];
  if (avoidCollisions) {
    middleware.push(
      flip({ padding: collisionPadding, crossAxis: false, fallbackAxisSideDirection: 'none' }),
      shift({ padding: collisionPadding }),
    );
  }
  middleware.push(
    size({
      padding: collisionPadding,
      apply({ availableWidth, availableHeight, rects }) {
        const { style } = content;
        style.setProperty(`${prefix}-trigger-width`, `${rects.reference.width}px`);
        style.setProperty(`${prefix}-available-width`, `${Math.max(0, availableWidth)}px`);
        style.setProperty(`${prefix}-available-height`, `${Math.max(0, availableHeight)}px`);
        // Exactly the trigger's width when asked; otherwise no inline width (the stylesheet keeps min-width at the trigger width).
        if (matchTriggerWidth) style.setProperty('width', `${rects.reference.width}px`);
        else style.removeProperty('width');
      },
    }),
    hide({ strategy: 'referenceHidden' }),
  );

  // `align: start` follows the TRIGGER's direction, even though the content is portaled somewhere that may not inherit it.
  const triggerPlatform = {
    ...platform,
    isRTL: () => getComputedStyle(trigger).direction === 'rtl',
  };

  const update = () => {
    void computePosition(trigger, content, {
      placement,
      strategy: 'fixed',
      middleware,
      platform: triggerPlatform,
    }).then(({ x, y, placement: used, middlewareData }) => {
      if (!active) return;
      const [usedSide = side, usedAlign = 'center'] = used.split('-');
      const { style } = content;
      style.setProperty('position', 'fixed');
      style.setProperty('left', '0px');
      style.setProperty('top', '0px');
      style.setProperty('transform', `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`);
      style.setProperty('visibility', middlewareData.hide?.referenceHidden ? 'hidden' : 'visible');
      content.setAttribute('data-side', usedSide);
      content.setAttribute('data-align', usedAlign === 'end' ? 'end' : usedAlign === 'start' ? 'start' : 'center');
    });
  };

  const stop = autoUpdate(trigger, content, update);
  return () => {
    active = false;
    stop();
  };
}
