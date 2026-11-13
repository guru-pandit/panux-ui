'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { getLayers, isTopLayer, pushLayer, type Layer } from '../layerStack/layerStack';
import { warnOnce } from '../warn/warn';

/**
 * Elements a user can reach with Tab. Disabled and inert elements and any
 * negative `tabindex` are excluded in code (see `isTabbable`), not here, so one
 * rule covers every item in the list.
 */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[contenteditable]:not([contenteditable="false"])',
  'audio[controls]',
  'video[controls]',
  'details > summary:first-of-type',
  'iframe',
  '[tabindex]',
].join(',');

/** The root `announce()` creates; modals never make it inert so announcements stay audible. */
const ANNOUNCER_SELECTOR = '[data-panux-announcer]';
const INERT_SKIP_TAGS = new Set(['SCRIPT', 'TEMPLATE', 'STYLE']);

/**
 * Whether the element is rendered: not `display: none` on itself or an
 * ancestor, not `visibility: hidden | collapse`, no `hidden` attribute on it or
 * an ancestor, and not inside an inert subtree. Uses `checkVisibility()` where
 * the browser has it (it also covers `content-visibility`), and otherwise walks
 * the element and its ancestors with `getComputedStyle`. jsdom has no
 * `checkVisibility`, but its `getComputedStyle` does honour a `<style>` sheet
 * for `display` and `visibility`, so the fallback path is what the unit tests
 * exercise. Layout-dependent hiding (zero size, off-screen, `opacity: 0`) is
 * not detected: those elements are still focusable in a browser.
 */
function isRendered(el: HTMLElement): boolean {
  if (el.closest('[inert]')) return false;
  if (typeof el.checkVisibility === 'function') {
    if (!el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true })) return false;
  }
  // Also run the walk when checkVisibility exists, so the `hidden` attribute
  // rule stays explicit for elements with `display` overridden. It costs one
  // getComputedStyle call per ancestor of every candidate (candidates x depth),
  // which is fine for an overlay's subtree but not free.
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    if (node.hidden) return false;
    if (getComputedStyle(node).display === 'none') return false;
  }
  const { visibility } = getComputedStyle(el);
  return visibility !== 'hidden' && visibility !== 'collapse';
}

function isTabbable(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled')) return false;
  // A control inside a disabled fieldset (outside its first legend) matches :disabled.
  if (el.matches(':disabled')) return false;
  // Any negative tabindex ("-1", "-2", ...) takes the element out of Tab order.
  const tabindex = Number.parseInt(el.getAttribute('tabindex') ?? '', 10);
  if (tabindex < 0) return false;
  return isRendered(el);
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isTabbable);
}

interface InertEntry {
  /** How many active traps made this element inert. */
  holds: number;
  /** How many active traps need it usable because their container is, or sits inside, it. */
  suspensions: number;
}

interface FocusTrapState {
  /** Elements a trap made inert. Elements that were inert before a trap arrived are never in here. */
  inert: Map<Element, InertEntry>;
}

/**
 * Versioned `globalThis` key so the ESM and CJS copies of this module share one
 * inert registry: two traps from different copies still release in any order
 * without un-inerting something the other still needs.
 */
const STATE_KEY = Symbol.for('@panux-ui/core/use-focus-trap@1');

type GlobalWithState = { [STATE_KEY]?: FocusTrapState };

function getState(): FocusTrapState {
  const host = globalThis as GlobalWithState;
  let state = host[STATE_KEY];
  if (!state) {
    state = { inert: new Map() };
    host[STATE_KEY] = state;
  }
  return state;
}

/** Makes the DOM match the registry: inert while held and not suspended, otherwise not inert; forgotten when unused. */
function syncInert(registry: Map<Element, InertEntry>, el: Element): void {
  const entry = registry.get(el);
  if (!entry) return;
  if (entry.holds > 0 && entry.suspensions === 0) el.setAttribute('inert', '');
  else el.removeAttribute('inert');
  if (entry.holds === 0 && entry.suspensions === 0) registry.delete(el);
}

/** The parent in the composed tree: the host for a shadow root's children, otherwise `parentNode`. */
function composedParent(node: Node): Node | null {
  const parent = node.parentNode;
  // nodeType 11 is a DocumentFragment; one with a `host` is a shadow root.
  if (parent && parent.nodeType === 11 && 'host' in parent) return (parent as ShadowRoot).host;
  return parent;
}

/** Whether `node` has `document.body` among its composed ancestors (shadow hosts included). */
function isInsideBody(node: Node): boolean {
  for (let current: Node | null = node; current; current = composedParent(current)) {
    if (current === document.body) return true;
  }
  return false;
}

/**
 * Sets `inert` on every sibling of `container` and of each of its ancestors,
 * walking up to (not including) `document.documentElement`, and returns a
 * function that undoes exactly that. At a shadow root the walk continues from
 * the host: the siblings inside that shadow tree and then the light-DOM
 * siblings of the host are made inert. `html`, `head` and `body` are never made
 * inert, and neither are `script`, `template` and `style`, the announcer root
 * (at any level) and anything already inert (its state is left untouched).
 * Each element is reference counted across traps, so overlapping traps release
 * in any order: the attribute comes off only when the last trap that added it
 * lets go. If an earlier trap had made the container (or one of its ancestors)
 * inert, it is made usable again for as long as this trap is active.
 */
function makeOthersInert(container: HTMLElement): () => void {
  const registry = getState().inert;
  const held: Element[] = [];
  const suspended: Element[] = [];
  const root = document.documentElement;

  if (!isInsideBody(container)) {
    warnOnce(
      'focus-trap-inert-outside-body',
      'useFocusTrap: `inertOthers` was requested but the container is not inside document.body, so the page cannot be made inert around it. Render the overlay inside document.body (for example with <Portal>).',
    );
  }

  for (let node: Node | null = container; node && node !== root; node = composedParent(node)) {
    const entry = registry.get(node as Element);
    if (entry) {
      entry.suspensions += 1;
      suspended.push(node as Element);
      syncInert(registry, node as Element);
    }
  }

  const protectedNodes = new Set<Element>([root, document.head, document.body]);
  for (let node: Node = container; node !== root;) {
    const parent: Node | null = node.parentNode;
    // A detached subtree, or a document: nothing further to walk.
    if (!parent || (parent.nodeType !== 1 && parent.nodeType !== 11)) break;
    for (const sibling of Array.from((parent as ParentNode).children)) {
      if (sibling === node) continue;
      if (protectedNodes.has(sibling)) continue;
      if (INERT_SKIP_TAGS.has(sibling.tagName)) continue;
      if (sibling.matches(ANNOUNCER_SELECTOR)) continue;
      const entry = registry.get(sibling);
      if (entry) {
        entry.holds += 1;
        held.push(sibling);
        syncInert(registry, sibling);
      } else if (!sibling.hasAttribute('inert')) {
        registry.set(sibling, { holds: 1, suspensions: 0 });
        held.push(sibling);
        syncInert(registry, sibling);
      }
    }
    const next = composedParent(node);
    if (!next) break;
    node = next;
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    // LIFO: the last change this trap made is the first one undone.
    for (let i = held.length - 1; i >= 0; i--) {
      const el = held[i]!;
      const entry = registry.get(el);
      if (!entry) continue;
      entry.holds -= 1;
      syncInert(registry, el);
    }
    for (let i = suspended.length - 1; i >= 0; i--) {
      const el = suspended[i]!;
      const entry = registry.get(el);
      if (!entry) continue;
      entry.suspensions -= 1;
      syncInert(registry, el);
    }
  };
}

export interface UseFocusTrapOptions {
  /**
   * Whether the trap is active. Turning it on moves focus into the container
   * and starts cycling Tab; turning it off (or unmounting) stops the trap and,
   * unless `restoreFocus` is `false`, returns focus to where it was.
   * @default true
   */
  enabled?: boolean;
  /**
   * An element to focus on activation instead of the first focusable
   * descendant. Ignored when it is not rendered inside the container.
   */
  initialFocus?: RefObject<HTMLElement | null>;
  /**
   * Whether to return focus to the element that was focused before the trap
   * activated when the trap ends.
   * @default true
   */
  restoreFocus?: boolean;
  /**
   * Whether to set `inert` on everything outside the container while the trap
   * is active, so assistive technology and pointer users cannot reach the
   * page behind a modal. The walk covers the siblings of the container and of
   * each ancestor up to `<html>` (never `html`, `head` or `body` themselves),
   * and crosses open shadow roots by continuing from the host. Skips `script`,
   * `template`, `style`, the `[data-panux-announcer]` root that `announce()`
   * creates (at any level), and anything that was already inert (which is left
   * exactly as it was). Overlapping traps may end in any order. In development
   * it warns once when the container is not inside `document.body`, because
   * nothing can be made inert around it there.
   * @default false
   */
  inertOthers?: boolean;
}

/**
 * Traps Tab/Shift+Tab focus cycling within the subtree of `ref`, moves initial
 * focus to `initialFocus` or else the first tabbable descendant (or the
 * container itself, made programmatically focusable with `tabindex="-1"` if it
 * has no tabindex) on activation, and restores focus to whatever was focused
 * beforehand when the trap ends. The `tabindex` the trap added to the
 * container is removed again when the trap ends; one the consumer set is never
 * touched. Required for every overlay per .claude/context/testing-strategy.md
 * "Focus management for overlays" must-have test.
 *
 * Tabbable means matching the usual interactive selectors (links, enabled form
 * controls, `contenteditable`, media with `controls`, the first `summary` of a
 * `details`, `iframe`, anything with a `tabindex`) and being rendered and not
 * excluded: not disabled, not inside an inert subtree or disabled fieldset, not
 * `hidden`, not hidden by `display: none` or `visibility: hidden` set inline
 * or by a stylesheet, and without a negative `tabindex` (`-1`, `-2`, ...).
 * Wrapping uses document order: it does not reproduce the browser ordering
 * for positive `tabindex` values, and it treats every radio button of a group
 * as tabbable although a browser tabs to only one of them. Both can make the
 * wrap point differ slightly from the real first or last stop.
 *
 * Nested traps share the layer stack of `@panux-ui/core/layer-stack`. Only the
 * top layer's trap acts on Tab and on focus leaving its container, so a second
 * modal opened on top of the first takes over, and closing it hands control
 * back. When focus lands outside the active trap's container (a script, a
 * click on something not inert) the trap puts it back on the element that last
 * had focus inside.
 *
 * Using it with `useDismissable` on the same container, as a modal Dialog does,
 * works with either hook order, but pass `dismissOnFocusOutside: false` to
 * `useDismissable`: the layer stack reports a focus change outside the layer to
 * the dismissable first, so with the default `true` it would close the dialog
 * in the same moment the trap pulls focus back. Escape and outside presses
 * still dismiss as usual. The trap only adds its own layer when no existing
 * layer already contains the container, so it never shadows the dismissable
 * Escape or outside-press handling.
 *
 * A known limitation follows from that rule: a trap on a region nested inside
 * an open overlay that belongs to a different component (a dismissable layer
 * that contains the region) adds no layer of its own, so both traps count as
 * active at once. Focus still settles inside the innermost region, because its
 * handlers pull focus back after the outer trap acts, but the outer trap Tab
 * wrap may move focus out of the region for an instant. Give the nested region
 * its own `useDismissable` layer when that matters.
 *
 * If setting up throws (for example a consumer element whose `focus()` throws),
 * everything set up so far is undone before the error propagates: no inert
 * elements, layer or document listeners are left behind.
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  {
    enabled = true,
    initialFocus,
    restoreFocus = true,
    inertOthers = false,
  }: UseFocusTrapOptions = {},
): void {
  const initialFocusRef = useRef(initialFocus);
  const restoreFocusRef = useRef(restoreFocus);
  initialFocusRef.current = initialFocus;
  restoreFocusRef.current = restoreFocus;

  useEffect(() => {
    if (!enabled) return;
    const container = ref.current;
    if (!container) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    // Everything the setup does registers its undo here, in order, and is
    // undone in reverse. The same list serves the effect cleanup and the
    // failure path, so a throw part-way through leaves nothing behind.
    const cleanups: Array<() => void> = [];
    function undo(): void {
      let failed = false;
      let firstError: unknown;
      for (let i = cleanups.length - 1; i >= 0; i--) {
        try {
          cleanups[i]!();
        } catch (error) {
          if (!failed) {
            failed = true;
            firstError = error;
          }
        }
      }
      cleanups.length = 0;
      if (failed) throw firstError;
    }

    try {
      // Join the layer stack unless a layer for this same overlay (a
      // `useDismissable` on this container) is already there.
      const covered = getLayers().some((existing) => existing.contains(container));
      const layer: Layer = { contains: (target) => container.contains(target) };
      if (!covered) cleanups.push(pushLayer(layer));

      // Only the trap on the top layer acts. A layer above that belongs to this overlay (contains the container) does not count.
      const isActive = (): boolean => {
        if (!covered && isTopLayer(layer)) return true;
        const layers = getLayers();
        const top = layers[layers.length - 1];
        return !top || top === layer || top.contains(container);
      };

      if (inertOthers) cleanups.push(makeOthersInert(container));

      const requested = initialFocusRef.current?.current;
      const initial =
        (requested && container.contains(requested) ? requested : undefined) ??
        getFocusable(container)[0] ??
        container;
      // A container with no focusable descendants and no tabindex of its own
      // is inert to `.focus()` in real browsers and jsdom alike: make it
      // programmatically focusable rather than relying on every consumer to
      // remember `tabIndex={-1}` on their overlay content. Taken off again
      // when the trap ends, since this trap added it.
      if (initial === container && !container.hasAttribute('tabindex')) {
        container.setAttribute('tabindex', '-1');
        cleanups.push(() => container.removeAttribute('tabindex'));
      }
      initial.focus();
      let lastFocused: HTMLElement = initial;

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Tab' || !isActive()) return;
        const items = getFocusable(container);
        if (items.length === 0) {
          event.preventDefault();
          return;
        }
        const first = items[0]!;
        const last = items[items.length - 1]!;
        const current = document.activeElement;
        if (!current || !container.contains(current)) {
          // Focus is outside (for example on body after the focused element was removed).
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && current === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && current === last) {
          event.preventDefault();
          first.focus();
        }
      };

      const handleFocusIn = (event: FocusEvent) => {
        const target = event.target as Node | null;
        if (!target || !isActive()) return;
        if (container.contains(target)) {
          lastFocused = target as HTMLElement;
          return;
        }
        const back =
          lastFocused.isConnected && container.contains(lastFocused)
            ? lastFocused
            : (getFocusable(container)[0] ?? container);
        back.focus();
      };

      document.addEventListener('keydown', handleKeyDown, true);
      document.addEventListener('focusin', handleFocusIn, true);
      cleanups.push(() => {
        document.removeEventListener('keydown', handleKeyDown, true);
        document.removeEventListener('focusin', handleFocusIn, true);
      });
    } catch (error) {
      try {
        undo();
      } catch {
        // The original error is the one worth reporting.
      }
      throw error;
    }

    return () => {
      try {
        // Inert comes off (inside undo) before focus is restored: an inert element cannot take focus.
        undo();
      } finally {
        if (restoreFocusRef.current) previouslyFocused?.focus();
      }
    };
  }, [enabled, ref, inertOthers]);
}
