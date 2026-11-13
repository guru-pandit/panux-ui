'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
} from 'react';

/**
 * The hiding styles are rendered through the `style` prop so the region is
 * hidden in server-rendered HTML and without JavaScript. React writes that as
 * an HTML `style` attribute in server output, which a strict `style-src`
 * Content-Security-Policy blocks; only client renders go through the CSSOM. So
 * after mount a layout effect applies the same values again through the CSSOM
 * (property assignment, like `announce()` in `@panux-ui/core`), which a strict
 * policy allows, and the region stays hidden after hydration. `Announce` ships
 * no stylesheet. `VisuallyHidden` is not reused because it lets a consumer
 * `style` override its values, and here nothing may un-hide the region.
 *
 * These are the same values as `visuallyHiddenStyle` in `@panux-ui/core`, kept
 * as a local copy on purpose: importing that constant from
 * `@panux-ui/core/visually-hidden` pulls `VisuallyHidden` and `Slot` into this
 * entry (about 420 B brotli over its size budget). The values are written in the
 * form the CSSOM reads back, and 'matches the shared visuallyHiddenStyle in
 * @panux-ui/core' in `Announce.test.tsx` fails if the two ever drift.
 */
const hiddenStyle = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: '0px',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0px, 0px, 0px, 0px)',
  whiteSpace: 'nowrap',
  border: '0px',
} as const satisfies CSSProperties;

/** The largest delay `setTimeout` honours; above it a timer fires at once. */
const MAX_DELAY = 2_147_483_647;
const DEFAULT_CLEAR_AFTER = 7000;

export interface AnnounceProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  /** The already-translated message to speak. Announce has no built-in strings. */
  children: string;
  /**
   * How urgently assistive technology should speak the message. `'polite'`
   * waits for the user to pause; `'assertive'` interrupts, so keep it for
   * errors that block the user.
   * @default 'polite'
   */
  politeness?: 'polite' | 'assertive';
  /**
   * Milliseconds after the message is written before it is cleared again, so a
   * stale message is not found by screen-reader virtual-cursor browsing. Only a
   * finite number from just above `0` up to `2147483647` (the largest delay a
   * timer supports) schedules a clear; `0`, a negative number, `NaN`,
   * `Infinity` and anything above `2147483647` mean the message is never
   * cleared automatically. Same rule as `clearAfter` in `announce()`.
   * @default 7000
   */
  clearAfter?: number;
}

/**
 * Speaks a message to screen-reader users through a visually hidden live
 * region rendered in place, so it lives inside whatever it is rendered in (for
 * example a modal that makes the rest of the page inert). For a message that
 * outlives the component that raised it, call `announce()` from
 * `@panux-ui/core/announce` instead.
 *
 * The region is always rendered, empty, so it exists before its text changes.
 * The message is written into it in an effect after mount, so a message
 * present on the first render is still spoken, and it is written again
 * whenever `children` changes. Repeating the same string does not re-announce
 * it; change the string or remount. A polite region uses `role="status"`; an
 * assertive one uses `aria-live="assertive"` without `role="alert"` so
 * assistive technology does not speak it twice. Both are `aria-atomic`.
 *
 * It renders no data attributes and has no `asChild`: the element's live-region
 * semantics are the whole contract, so it cannot be swapped for another element.
 * A consumer `style` is applied first and the hiding styles after it, so it can
 * never make the region visible. `{...rest}` is spread first and `role`,
 * `aria-live`, `aria-atomic` and the hiding styles are forced after it, so a
 * consumer cannot override them (a documented exception to "spread rest last").
 *
 * @example
 * <Announce>{t('saved')}</Announce>
 */
export const Announce = forwardRef<HTMLSpanElement, AnnounceProps>(function Announce(
  { children, politeness = 'polite', clearAfter = DEFAULT_CLEAR_AFTER, style, ...rest },
  ref,
) {
  const [text, setText] = useState('');
  const elRef = useRef<HTMLSpanElement | null>(null);

  const setRefs = useCallback(
    (node: HTMLSpanElement | null) => {
      elRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Re-apply the hiding styles through the CSSOM (see `hiddenStyle`).
  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const cssom = el.style as unknown as Record<string, string>;
    for (const [property, value] of Object.entries(hiddenStyle)) cssom[property] = String(value);
  }, []);

  useEffect(() => {
    setText(children);
    if (!Number.isFinite(clearAfter) || clearAfter <= 0 || clearAfter > MAX_DELAY) return undefined;
    const timer = setTimeout(() => setText(''), clearAfter);
    return () => clearTimeout(timer);
  }, [children, clearAfter]);

  // Both keys are always set (to undefined where unused), after `rest`, so a
  // consumer `role` or `aria-live` can never change the politeness contract.
  const live: Pick<ComponentPropsWithoutRef<'span'>, 'role' | 'aria-live'> = politeness ===
  'assertive'
    ? { role: undefined, 'aria-live': 'assertive' }
    : { role: 'status', 'aria-live': undefined };

  return (
    <span ref={setRefs} {...rest} {...live} aria-atomic="true" style={{ ...style, ...hiddenStyle }}>
      {text}
    </span>
  );
});
