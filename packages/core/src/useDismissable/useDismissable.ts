'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { pushLayer, type Layer } from '../layerStack/layerStack';

export interface UseDismissableOptions {
  /**
   * Whether the layer is registered. Turning it on registers the layer on top
   * of the shared layer stack; turning it off (or unmounting) removes it.
   * @default true
   */
  enabled?: boolean;
  /** Called when the layer should close: Escape, a press outside, or focus moving outside. */
  onDismiss: () => void;
  /**
   * Elements that count as inside the layer even though they are not in its
   * element, typically the trigger that opened it. Pressing the trigger then
   * does not dismiss the layer just before the trigger's own click reopens it.
   */
  excludeRefs?: RefObject<HTMLElement | null>[];
  /**
   * Called on Escape when this is the top layer, before `onDismiss`. Call
   * `event.preventDefault()` to keep the layer open.
   */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /**
   * Called on a press outside, before `onDismiss`. Call `event.preventDefault()`
   * to keep the layer open (the layers below it stay open too). On touch it runs
   * at the `click` that follows the press, not at the press.
   */
  onPointerDownOutside?: (event: PointerEvent) => void;
  /**
   * Whether focus moving to an element outside the top layer dismisses it.
   * @default true
   */
  dismissOnFocusOutside?: boolean;
}

/**
 * The shared dismissal behavior every overlay (Popover, Dialog, Menu, ...)
 * needs. While `enabled`, the hook registers one layer on the shared layer
 * stack (`@panux-ui/core/layer-stack`), and the stack decides which layer a
 * given event belongs to:
 *
 * Escape dismisses only the top layer, so one key press closes one layer, and
 * it is ignored while an IME is composing. A press outside dismisses layers from
 * the top down until it reaches a layer that contains the press, or only the top
 * layer when none does. On touch the decision waits for the click, so a scroll
 * does not dismiss. Focus moving outside the top layer dismisses it unless
 * `dismissOnFocusOutside` is `false`. Layers are ordered by the moment they
 * were enabled; a nested layer enabled in the same render commit as its parent
 * is ordered below it (child effects run first), which is a known limitation.
 *
 * `onDismiss` and the other callbacks are kept in refs internally, so passing a
 * fresh inline function each render does not tear down and re-register the
 * layer.
 */
export function useDismissable(
  ref: RefObject<HTMLElement | null>,
  {
    enabled = true,
    onDismiss,
    excludeRefs,
    onEscapeKeyDown,
    onPointerDownOutside,
    dismissOnFocusOutside = true,
  }: UseDismissableOptions,
): void {
  const onDismissRef = useRef(onDismiss);
  const excludeRefsRef = useRef(excludeRefs);
  const onEscapeKeyDownRef = useRef(onEscapeKeyDown);
  const onPointerDownOutsideRef = useRef(onPointerDownOutside);
  const dismissOnFocusOutsideRef = useRef(dismissOnFocusOutside);
  onDismissRef.current = onDismiss;
  excludeRefsRef.current = excludeRefs;
  onEscapeKeyDownRef.current = onEscapeKeyDown;
  onPointerDownOutsideRef.current = onPointerDownOutside;
  dismissOnFocusOutsideRef.current = dismissOnFocusOutside;

  useEffect(() => {
    if (!enabled) return;

    const layer: Layer = {
      contains(target) {
        if (ref.current?.contains(target)) return true;
        return (excludeRefsRef.current ?? []).some((excluded) => excluded.current?.contains(target));
      },
      onEscape(event) {
        onEscapeKeyDownRef.current?.(event);
        if (event.defaultPrevented) return;
        onDismissRef.current();
      },
      onPointerDownOutside(event) {
        onPointerDownOutsideRef.current?.(event);
        if (event.defaultPrevented) return false;
        onDismissRef.current();
        return true;
      },
      onFocusOutside() {
        if (dismissOnFocusOutsideRef.current) onDismissRef.current();
      },
    };

    return pushLayer(layer);
  }, [enabled, ref]);
}
