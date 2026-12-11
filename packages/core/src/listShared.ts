/**
 * Pure list-navigation and typeahead helpers shared by the list-like controls
 * (Select now, Menu and Combobox later). No React, no DOM: every function takes
 * plain arrays and returns an index, so the behaviour is unit-testable without
 * rendering anything and the file is safe to import from a Server Component
 * module graph. Not a public entry; it is bundled into the entries that use it.
 *
 * Indexes are positions in the caller's item array. `-1` always means "no
 * item": as an input it is "nothing highlighted yet", as a result it is "no
 * enabled item to move to" and the caller keeps its current highlight.
 * Disabled items are described by a parallel `disabled` flag array.
 */

/** How many enabled items PageUp and PageDown move over. */
export const PAGE_STEP = 10;

/** Milliseconds of silence after which the typeahead buffer starts over. */
export const TYPEAHEAD_RESET_MS = 500;

/**
 * The first enabled index after `from`. A `from` below zero means nothing is
 * highlighted, so the first enabled item is returned. At the end it returns
 * `-1`, or wraps to the first enabled item when `wrap` is set. `-1` is also
 * returned when no item is enabled.
 */
export function nextEnabledIndex(disabled: readonly boolean[], from: number, wrap = false): number {
  const length = disabled.length;
  for (let i = Math.max(from + 1, 0); i < length; i++) if (!disabled[i]) return i;
  return wrap ? firstEnabledIndex(disabled) : -1;
}

/**
 * The last enabled index before `from`. A `from` below zero means nothing is
 * highlighted, so the last enabled item is returned (Up from a fresh list goes
 * to the end). At the start it returns `-1`, or wraps to the last enabled item
 * when `wrap` is set.
 */
export function previousEnabledIndex(
  disabled: readonly boolean[],
  from: number,
  wrap = false,
): number {
  const start = from < 0 ? disabled.length : Math.min(from, disabled.length);
  for (let i = start - 1; i >= 0; i--) if (!disabled[i]) return i;
  return wrap ? lastEnabledIndex(disabled) : -1;
}

/** The first enabled index, or `-1` when every item is disabled (or there are none). */
export function firstEnabledIndex(disabled: readonly boolean[]): number {
  for (let i = 0; i < disabled.length; i++) if (!disabled[i]) return i;
  return -1;
}

/** The last enabled index, or `-1` when every item is disabled (or there are none). */
export function lastEnabledIndex(disabled: readonly boolean[]): number {
  for (let i = disabled.length - 1; i >= 0; i--) if (!disabled[i]) return i;
  return -1;
}

/**
 * The index PageDown (`direction` 1) or PageUp (`direction` -1) lands on:
 * `step` enabled items away from `from`, or the last (first) enabled item when
 * fewer remain. Disabled items are skipped and do not count. With nothing
 * highlighted it counts from the matching edge. Returns `-1` when no item is
 * enabled.
 */
export function pageEnabledIndex(
  disabled: readonly boolean[],
  from: number,
  direction: 1 | -1,
  step = PAGE_STEP,
): number {
  let index = from;
  let landed = -1;
  for (let moved = 0; moved < step; moved++) {
    const next =
      direction === 1 ? nextEnabledIndex(disabled, index) : previousEnabledIndex(disabled, index);
    if (next === -1) break;
    landed = next;
    index = next;
  }
  if (landed === -1) {
    // Already at the edge (or nothing enabled): stay on the current enabled item, else the edge.
    if (from >= 0 && from < disabled.length && !disabled[from]) return from;
    return direction === 1 ? lastEnabledIndex(disabled) : firstEnabledIndex(disabled);
  }
  return landed;
}

/** Typeahead state: the typed characters and when the last one arrived (ms). */
export interface TypeaheadState {
  buffer: string;
  time: number;
}

/** The longest typeahead buffer kept (characters): older ones fall off the front, so holding a key cannot grow it without bound. */
export const TYPEAHEAD_MAX_BUFFER = 64;

/** The state before any key has been typed. */
export const EMPTY_TYPEAHEAD: TypeaheadState = { buffer: '', time: 0 };

/** The parts of a keydown the typeahead looks at. */
export interface TypeaheadKey {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** `event.isComposing`, true while an IME composition is in progress. */
  isComposing?: boolean;
}

/** What `typeahead` returns: the next state, whether the key was a typeahead key, and the match. */
export interface TypeaheadResult {
  state: TypeaheadState;
  /** True when the key fed the typeahead (the caller should `preventDefault`). */
  handled: boolean;
  /** The matched item index, or `-1` for no match (or an unhandled key). */
  index: number;
}

/** Case-insensitive, accent-insensitive form of a label or typed text. */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * A tiny pure state machine for type-to-select. Feed it each keydown with the
 * current time; it returns the next state and the index to highlight.
 *
 * Only a single printable character counts: IME composition (`isComposing` or
 * the `Process` key), Ctrl, Meta and Alt chords, and named keys are ignored and
 * leave the state untouched. A space only counts while a word is being typed
 * (the buffer is live), so a lone Space stays free for the caller to select.
 * The buffer starts over after `TYPEAHEAD_RESET_MS` of silence. Matching is a
 * folded prefix match over `labels` (enabled items only), searching from
 * `current` and wrapping. Typing the same letter repeatedly cycles through the
 * items that start with it, beginning after `current`. The buffer keeps at
 * most `TYPEAHEAD_MAX_BUFFER` characters. `foldedLabels` (optional, parallel to
 * `labels`) holds each label already passed through `foldText`: a caller that
 * folds once per item set passes it so no keydown re-folds every label.
 */
export function typeahead(
  state: TypeaheadState,
  event: TypeaheadKey,
  now: number,
  labels: readonly string[],
  disabled: readonly boolean[],
  current: number,
  foldedLabels?: readonly string[],
): TypeaheadResult {
  const ignored: TypeaheadResult = { state, handled: false, index: -1 };
  if (event.isComposing || event.key === 'Process') return ignored;
  if (event.ctrlKey || event.metaKey || event.altKey) return ignored;
  if ([...event.key].length !== 1) return ignored;

  const live = state.buffer !== '' && now - state.time <= TYPEAHEAD_RESET_MS;
  if (event.key === ' ' && !live) return ignored;

  const chars = [...((live ? state.buffer : '') + foldText(event.key))].slice(-TYPEAHEAD_MAX_BUFFER);
  const buffer = chars.join('');
  const next: TypeaheadState = { buffer, time: now };
  const repeated = chars.length > 1 && chars.every((char) => char === chars[0]);
  const needle = repeated ? (chars[0] as string) : buffer;
  // A single new letter (or a repeated one) moves past the current item; a longer word may stay on it.
  const startOffset = chars.length === 1 || repeated ? 1 : 0;

  const count = labels.length;
  const origin = current < 0 ? 0 : current;
  for (let step = 0; step < count; step++) {
    const i = (origin + (current < 0 ? step : step + startOffset)) % count;
    if (!disabled[i] && (foldedLabels ? (foldedLabels[i] ?? '') : foldText(labels[i] ?? '')).startsWith(needle)) {
      return { state: next, handled: true, index: i };
    }
  }
  return { state: next, handled: true, index: -1 };
}
