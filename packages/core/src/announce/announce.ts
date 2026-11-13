import { visuallyHiddenStyle } from '../VisuallyHidden/visuallyHiddenStyle';
import { normalizeDelay } from './normalizeDelay';

/**
 * Options for {@link announce}.
 */
export interface AnnounceOptions {
  /**
   * How urgently assistive technology should speak the message. `'polite'`
   * waits for the user to pause; `'assertive'` interrupts. Prefer `'polite'`
   * and keep `'assertive'` for errors that block the user.
   * @default 'polite'
   */
  politeness?: 'polite' | 'assertive';
  /**
   * Milliseconds after the message is written before it is cleared again, so
   * a stale message is not found by screen-reader virtual-cursor browsing.
   * Only a finite number from just above `0` up to `2147483647` (the largest
   * delay a timer supports) schedules a clear. `0`, a negative number, `NaN`,
   * `Infinity` and anything above `2147483647` mean the message is never
   * cleared automatically (it stays until the next `announce` to the same
   * politeness).
   * @default 7000
   */
  clearAfter?: number;
}

type Politeness = 'polite' | 'assertive';

interface Region {
  el: HTMLElement;
  setTimer: ReturnType<typeof setTimeout> | undefined;
  clearTimer: ReturnType<typeof setTimeout> | undefined;
}

interface AnnouncerState {
  root: HTMLElement;
  regions: Record<Politeness, Region>;
}

/**
 * Versioned `globalThis` key: ESM and CJS copies of this module, and any
 * duplicate bundle, share one announcer root instead of each appending its own.
 */
const STATE_KEY = Symbol.for('@panux-ui/core/announce@1');

/** Delay between emptying a region and writing the message into it. */
const SET_DELAY = 100;
const DEFAULT_CLEAR_AFTER = 7000;

type GlobalWithState = { [STATE_KEY]?: AnnouncerState };

/**
 * Applies `visuallyHiddenStyle` (the same values as `VisuallyHidden`) through
 * the CSSOM, one property at a time, never a `style` attribute string, so a
 * strict `style-src` Content-Security-Policy does not block it.
 */
function hide(el: HTMLElement): void {
  const style = el.style as unknown as Record<string, string>;
  for (const [property, value] of Object.entries(visuallyHiddenStyle)) style[property] = value;
}

function createRegion(parent: HTMLElement, politeness: Politeness): Region {
  const el = document.createElement('div');
  // Deliberately no `role`: `aria-live` alone is enough, and adding
  // role="status" / role="alert" on top makes some screen readers speak twice.
  el.setAttribute('aria-live', politeness);
  el.setAttribute('aria-atomic', 'true');
  parent.appendChild(el);
  return { el, setTimer: undefined, clearTimer: undefined };
}

function cancelTimers(region: Region): void {
  clearTimeout(region.setTimer);
  clearTimeout(region.clearTimer);
  region.setTimer = undefined;
  region.clearTimer = undefined;
}

function getState(): AnnouncerState {
  const holder = globalThis as GlobalWithState;
  const existing = holder[STATE_KEY];
  if (existing?.root.isConnected) return existing;

  // The root was never created, or something removed it from the document
  // (a test resetting `document.body`, a framework re-rendering `body`).
  if (existing) {
    cancelTimers(existing.regions.polite);
    cancelTimers(existing.regions.assertive);
  }
  const root = document.createElement('div');
  root.setAttribute('data-panux-announcer', '');
  hide(root);
  const state: AnnouncerState = {
    root,
    regions: {
      polite: createRegion(root, 'polite'),
      assertive: createRegion(root, 'assertive'),
    },
  };
  document.body.appendChild(root);
  holder[STATE_KEY] = state;
  return state;
}

/**
 * Speak a message through a global, visually hidden live region.
 *
 * The first call lazily creates one `div[data-panux-announcer]` at the end of
 * `document.body`, holding two regions (`aria-live="polite"` and
 * `aria-live="assertive"`, both `aria-atomic="true"`, neither with a `role`).
 * Later calls reuse it, and it is recreated if it was removed from the
 * document. Each call empties the chosen region, then writes the message after
 * 100 ms, so repeating an identical message is spoken again and a region that
 * was only just created has time to register with assistive technology. The
 * message is cleared `clearAfter` ms later (7000 by default; `0`, a negative
 * number, `NaN`, `Infinity` or above 2147483647 keeps it), but only if the region still holds that same message, and a newer
 * `announce` to the same politeness cancels any pending write or clear from an
 * older one. The two regions are independent.
 *
 * It carries no built-in strings: the caller passes an already-translated
 * message. Called on the server (no `document`) it does nothing, so it is safe
 * to import from a Server Component and to call from shared code.
 *
 * Use `announce()` for status messages that outlive the component that raised
 * them. For a message that must be silenced when a modal makes the rest of the
 * page inert, render the in-place `<Announce>` component from
 * `@panux-ui/react` inside the modal instead. Modals set `inert` on everything
 * outside them except `[data-panux-announcer]`, and the focus trap skips that
 * root; this is a contract other primitives rely on, so do not rename the
 * attribute or move the root inside another element.
 *
 * @example
 * announce(t('saved')); // polite, cleared after 7 s
 * announce(t('saveFailed'), { politeness: 'assertive' });
 */
export function announce(message: string, options: AnnounceOptions = {}): void {
  if (typeof document === 'undefined') return;

  const { politeness = 'polite', clearAfter = DEFAULT_CLEAR_AFTER } = options;
  const clearDelay = normalizeDelay(clearAfter);
  const region = getState().regions[politeness];

  cancelTimers(region);
  region.el.textContent = '';

  region.setTimer = setTimeout(() => {
    region.setTimer = undefined;
    region.el.textContent = message;

    if (clearDelay !== undefined) {
      region.clearTimer = setTimeout(() => {
        region.clearTimer = undefined;
        if (region.el.textContent === message) region.el.textContent = '';
      }, clearDelay);
    }
  }, SET_DELAY);
}
