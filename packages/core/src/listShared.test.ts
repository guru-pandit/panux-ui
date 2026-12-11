import { describe, expect, it } from 'vitest';
import {
  EMPTY_TYPEAHEAD,
  PAGE_STEP,
  TYPEAHEAD_MAX_BUFFER,
  TYPEAHEAD_RESET_MS,
  firstEnabledIndex,
  foldText,
  lastEnabledIndex,
  nextEnabledIndex,
  pageEnabledIndex,
  previousEnabledIndex,
  typeahead,
  type TypeaheadResult,
  type TypeaheadState,
} from './listShared';

const none = (n: number) => Array.from({ length: n }, () => false);

describe('nextEnabledIndex / previousEnabledIndex', () => {
  it('moves one enabled item', () => {
    expect(nextEnabledIndex(none(3), 0)).toBe(1);
    expect(previousEnabledIndex(none(3), 2)).toBe(1);
  });

  it('skips disabled items in both directions', () => {
    const d = [false, true, true, false, true, false];
    expect(nextEnabledIndex(d, 0)).toBe(3);
    expect(nextEnabledIndex(d, 3)).toBe(5);
    expect(previousEnabledIndex(d, 5)).toBe(3);
    expect(previousEnabledIndex(d, 3)).toBe(0);
  });

  it('does not wrap by default: -1 at either end', () => {
    expect(nextEnabledIndex(none(3), 2)).toBe(-1);
    expect(previousEnabledIndex(none(3), 0)).toBe(-1);
    expect(nextEnabledIndex([false, false, true], 1)).toBe(-1);
  });

  it('wraps to the opposite enabled end when asked', () => {
    expect(nextEnabledIndex([true, false, false], 2, true)).toBe(1);
    expect(previousEnabledIndex([false, false, true], 0, true)).toBe(1);
  });

  it('treats a negative from as nothing highlighted', () => {
    expect(nextEnabledIndex([true, false, false], -1)).toBe(1);
    expect(previousEnabledIndex([false, false, true], -1)).toBe(1);
  });

  it('returns -1 when nothing is enabled, even with wrap', () => {
    expect(nextEnabledIndex([true, true], 0, true)).toBe(-1);
    expect(previousEnabledIndex([true, true], 1, true)).toBe(-1);
    expect(nextEnabledIndex([], -1, true)).toBe(-1);
  });
});

describe('firstEnabledIndex / lastEnabledIndex', () => {
  it('skip disabled edges', () => {
    const d = [true, false, false, true];
    expect(firstEnabledIndex(d)).toBe(1);
    expect(lastEnabledIndex(d)).toBe(2);
  });
  it('return -1 for an empty or fully disabled list', () => {
    expect(firstEnabledIndex([])).toBe(-1);
    expect(lastEnabledIndex([true])).toBe(-1);
  });
});

describe('pageEnabledIndex', () => {
  it('moves 10 enabled items by default', () => {
    expect(PAGE_STEP).toBe(10);
    expect(pageEnabledIndex(none(30), 2, 1)).toBe(12);
    expect(pageEnabledIndex(none(30), 25, -1)).toBe(15);
  });

  it('goes to the end when fewer than 10 remain', () => {
    expect(pageEnabledIndex(none(15), 8, 1)).toBe(14);
    expect(pageEnabledIndex(none(15), 4, -1)).toBe(0);
  });

  it('counts only enabled items', () => {
    // 12 items, every other one disabled: 6 enabled (0,2,4,6,8,10) then 11 disabled.
    const d = Array.from({ length: 12 }, (_, i) => i % 2 === 1);
    expect(pageEnabledIndex(d, 0, 1)).toBe(10);
    const d2 = Array.from({ length: 30 }, (_, i) => i % 2 === 1);
    expect(pageEnabledIndex(d2, 0, 1)).toBe(20);
  });

  it('lands on an enabled item when the edge is disabled', () => {
    expect(pageEnabledIndex([false, false, false, true], 0, 1)).toBe(2);
  });

  it('stays put at the edge and counts from the edge with nothing highlighted', () => {
    expect(pageEnabledIndex(none(5), 4, 1)).toBe(4);
    expect(pageEnabledIndex(none(5), -1, 1)).toBe(4);
    expect(pageEnabledIndex(none(5), -1, -1)).toBe(0);
    expect(pageEnabledIndex([true, true], 0, 1)).toBe(-1);
  });
});

describe('foldText', () => {
  it('lowercases and strips accents', () => {
    expect(foldText('Éclair')).toBe('eclair');
    expect(foldText('Zoë')).toBe('zoe');
  });
});

describe('typeahead', () => {
  const labels = ['Apple', 'Apricot', 'Banana', 'Avocado', 'Blueberry', 'Écru'];
  const noneDisabled = none(labels.length);

  function press(
    state: TypeaheadState,
    key: string,
    now: number,
    current = -1,
    disabled: readonly boolean[] = noneDisabled,
    extra: Partial<Parameters<typeof typeahead>[1]> = {},
  ): TypeaheadResult {
    return typeahead(state, { key, ...extra }, now, labels, disabled, current);
  }

  it('matches a prefix, case-insensitively', () => {
    expect(press(EMPTY_TYPEAHEAD, 'b', 0).index).toBe(2);
    expect(press(EMPTY_TYPEAHEAD, 'B', 0).index).toBe(2);
  });

  it('folds accents on both sides', () => {
    expect(press(EMPTY_TYPEAHEAD, 'e', 0).index).toBe(5);
    expect(press(EMPTY_TYPEAHEAD, 'é', 0).index).toBe(5);
  });

  it('accumulates a word within the reset window', () => {
    const a = press(EMPTY_TYPEAHEAD, 'a', 0);
    expect(a.index).toBe(0);
    const ap = press(a.state, 'p', 100, a.index);
    expect(ap.index).toBe(0);
    const apr = press(ap.state, 'r', 200, ap.index);
    expect(apr.index).toBe(1);
    expect(apr.state.buffer).toBe('apr');
  });

  it('resets the buffer after 500 ms of silence', () => {
    const a = press(EMPTY_TYPEAHEAD, 'a', 0);
    // Exactly at the limit the buffer is still live.
    expect(press(a.state, 'p', TYPEAHEAD_RESET_MS, a.index).state.buffer).toBe('ap');
    // One millisecond later it starts over: "b" is searched alone, not "ab".
    const late = press(a.state, 'b', TYPEAHEAD_RESET_MS + 1, a.index);
    expect(late.state.buffer).toBe('b');
    expect(late.index).toBe(2);
  });

  it('cycles through items for a repeated single letter', () => {
    let r = press(EMPTY_TYPEAHEAD, 'a', 0);
    expect(r.index).toBe(0);
    r = press(r.state, 'a', 50, r.index);
    expect(r.index).toBe(1);
    r = press(r.state, 'a', 100, r.index);
    expect(r.index).toBe(3);
    r = press(r.state, 'a', 150, r.index);
    expect(r.index).toBe(0);
  });

  it('a single letter moves past the current item even after the buffer reset', () => {
    expect(press(EMPTY_TYPEAHEAD, 'a', 0, 0).index).toBe(1);
  });

  it('skips disabled items', () => {
    const d = [true, false, false, true, false, false];
    expect(press(EMPTY_TYPEAHEAD, 'a', 0, -1, d).index).toBe(1);
    expect(press(EMPTY_TYPEAHEAD, 'a', 0, 1, d).index).toBe(1);
    expect(press(EMPTY_TYPEAHEAD, 'b', 0, -1, [false, false, true, false, false, false]).index).toBe(4);
  });

  it('reports no match as -1 but still handled', () => {
    const r = press(EMPTY_TYPEAHEAD, 'z', 0);
    expect(r).toMatchObject({ handled: true, index: -1 });
  });

  it('ignores IME composition and the Process key', () => {
    const composing = press(EMPTY_TYPEAHEAD, 'a', 0, -1, noneDisabled, { isComposing: true });
    expect(composing).toEqual({ state: EMPTY_TYPEAHEAD, handled: false, index: -1 });
    expect(press(EMPTY_TYPEAHEAD, 'Process', 0).handled).toBe(false);
  });

  it('ignores modifier chords and named keys without touching state', () => {
    for (const extra of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      const r = press(EMPTY_TYPEAHEAD, 'a', 0, -1, noneDisabled, extra);
      expect(r.handled).toBe(false);
      expect(r.state).toBe(EMPTY_TYPEAHEAD);
    }
    for (const key of ['ArrowDown', 'Enter', 'Escape', 'Tab', 'Shift', 'Backspace']) {
      expect(press(EMPTY_TYPEAHEAD, key, 0).handled).toBe(false);
    }
  });

  it('leaves a lone Space unhandled but accepts it inside a live word', () => {
    expect(press(EMPTY_TYPEAHEAD, ' ', 0).handled).toBe(false);
    const spaced = ['New York', 'Newark', 'Nice'];
    const n = typeahead(EMPTY_TYPEAHEAD, { key: 'n' }, 0, spaced, none(3), -1);
    const ne = typeahead(n.state, { key: 'e' }, 10, spaced, none(3), n.index);
    const sp = typeahead(typeahead(ne.state, { key: 'w' }, 20, spaced, none(3), ne.index).state, { key: ' ' }, 30, spaced, none(3), 0);
    expect(sp.handled).toBe(true);
    expect(sp.state.buffer).toBe('new ');
    expect(sp.index).toBe(0);
  });

  it('handles an empty list', () => {
    expect(typeahead(EMPTY_TYPEAHEAD, { key: 'a' }, 0, [], [], -1)).toMatchObject({ handled: true, index: -1 });
  });
});

describe('listShared edge cases', () => {
  const fruit = ['Apple', 'Apricot', 'Banana', 'Avocado'];
  const off = (n: number) => Array.from({ length: n }, () => false);

  it('a repeated letter cycles over ENABLED items only and skips a disabled match', () => {
    const d = [false, true, false, false];
    let r = typeahead(EMPTY_TYPEAHEAD, { key: 'a' }, 0, fruit, d, -1);
    expect(r.index).toBe(0);
    r = typeahead(r.state, { key: 'a' }, 10, fruit, d, r.index);
    expect(r.index).toBe(3);
    r = typeahead(r.state, { key: 'a' }, 20, fruit, d, r.index);
    expect(r.index).toBe(0);
  });

  it('a repeated letter with a single match stays on it', () => {
    let r = typeahead(EMPTY_TYPEAHEAD, { key: 'b' }, 0, fruit, off(4), -1);
    expect(r.index).toBe(2);
    r = typeahead(r.state, { key: 'b' }, 10, fruit, off(4), r.index);
    expect(r.index).toBe(2);
  });

  it('an emoji or other astral character counts as one key, not two', () => {
    const labels = ['😀 Smile', 'Sad'];
    const r = typeahead(EMPTY_TYPEAHEAD, { key: '😀' }, 0, labels, off(2), -1);
    expect(r).toMatchObject({ handled: true, index: 0 });
  });

  it('a decomposed accent typed as base plus combining mark matches the folded label', () => {
    const labels = ['Zebra', 'Éclair'];
    const r = typeahead(EMPTY_TYPEAHEAD, { key: 'E\u0301' }, 0, labels, off(2), -1);
    // A two-code-point key is not a single printable character: ignored, never a crash.
    expect(r.handled).toBe(false);
    const plain = typeahead(EMPTY_TYPEAHEAD, { key: 'e' }, 0, labels, off(2), -1);
    expect(plain.index).toBe(1);
  });

  it('an uppercase typed word matches a lowercase label', () => {
    const a = typeahead(EMPTY_TYPEAHEAD, { key: 'B' }, 0, fruit, off(4), -1);
    const ba = typeahead(a.state, { key: 'A' }, 5, fruit, off(4), a.index);
    expect(ba.state.buffer).toBe('ba');
    expect(ba.index).toBe(2);
  });

  it('a longer word may stay on the current item, but a mismatch keeps the buffer and reports -1', () => {
    const a = typeahead(EMPTY_TYPEAHEAD, { key: 'a' }, 0, fruit, off(4), -1);
    const ap = typeahead(a.state, { key: 'p' }, 5, fruit, off(4), a.index);
    expect(ap.index).toBe(0);
    const apx = typeahead(ap.state, { key: 'x' }, 10, fruit, off(4), ap.index);
    expect(apx).toMatchObject({ handled: true, index: -1 });
    expect(apx.state.buffer).toBe('apx');
  });

  it('a space inside a LIVE buffer extends it, and one after the reset is ignored again', () => {
    const labels = ['New York', 'Newark'];
    const n = typeahead(EMPTY_TYPEAHEAD, { key: 'n' }, 0, labels, off(2), -1);
    const stale = typeahead(n.state, { key: ' ' }, TYPEAHEAD_RESET_MS + 1, labels, off(2), n.index);
    expect(stale.handled).toBe(false);
    const live = typeahead(n.state, { key: ' ' }, TYPEAHEAD_RESET_MS, labels, off(2), n.index);
    expect(live.handled).toBe(true);
    expect(live.state.buffer).toBe('n ');
  });

  it('a stale current index beyond the list never throws or returns an out-of-range index', () => {
    const r = typeahead(EMPTY_TYPEAHEAD, { key: 'a' }, 0, fruit, off(4), 99);
    expect(r.index === -1 || (r.index >= 0 && r.index < fruit.length)).toBe(true);
  });

  it('navigation helpers tolerate a from index beyond the list', () => {
    expect(nextEnabledIndex(off(3), 10)).toBe(-1);
    expect(nextEnabledIndex(off(3), 10, true)).toBe(0);
    expect(previousEnabledIndex(off(3), 10)).toBe(2);
  });

  it('page with a custom step and a disabled landing spot', () => {
    const d = [false, false, true, false, false];
    expect(pageEnabledIndex(d, 0, 1, 2)).toBe(3);
    expect(pageEnabledIndex(d, 4, -1, 3)).toBe(0);
  });

  it('page from a disabled current item moves from its position', () => {
    const d = [false, true, false, false];
    expect(pageEnabledIndex(d, 1, 1, 1)).toBe(2);
    expect(pageEnabledIndex(d, 1, -1, 1)).toBe(0);
  });
});

describe('typeahead buffer cap and pre-folded labels', () => {
  it('keeps at most TYPEAHEAD_MAX_BUFFER characters while keys keep arriving under the reset time', () => {
    let state: TypeaheadState = EMPTY_TYPEAHEAD;
    for (let i = 0; i < 500; i++) {
      state = typeahead(state, { key: i % 2 === 0 ? 'x' : 'y' }, i, ['x'], [false], -1).state;
    }
    expect([...state.buffer]).toHaveLength(TYPEAHEAD_MAX_BUFFER);
    expect(TYPEAHEAD_MAX_BUFFER).toBe(64);
    // The newest characters are the ones kept.
    expect(state.buffer.endsWith('xy')).toBe(true);
  });

  it('matches against the pre-folded labels when given, without folding the labels again', () => {
    const result = typeahead(EMPTY_TYPEAHEAD, { key: 'a' }, 0, ['ZZZ', 'QQQ'], [false, false], -1, ['zzz', 'apple']);
    expect(result.index).toBe(1);
  });
});
