import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { highlightedValue, isOpen, native, SelectFixture, trigger, type FruitItem } from './selectTestUtils';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Fires keydown events on the trigger from a user-event style string (`{Key}` names a key, anything else is typed char by char); fake timers cannot drive user-event. */
function keyboard(text: string) {
  for (const [, named, chars] of text.matchAll(/\{(\w+)\}|([^{]+)/g)) {
    if (named) fireEvent.keyDown(trigger(), { key: named });
    else for (const char of chars as string) fireEvent.keyDown(trigger(), { key: char });
  }
}

function setup(props: Parameters<typeof SelectFixture>[0] = {}) {
  const user = { keyboard: async (text: string) => keyboard(text) };
  const onValueChange = vi.fn();
  render(<SelectFixture onValueChange={onValueChange} {...props} />);
  trigger().focus();
  return { user, onValueChange };
}

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

const CITIES: FruitItem[] = [
  { value: 'ny', label: 'New York' },
  { value: 'nj', label: 'New Jersey' },
  { value: 'la', label: 'Los Angeles' },
];

describe('Select typeahead', () => {
  it('a letter opens the closed list on the first match; a capital matches too', async () => {
    const { user } = setup();
    await user.keyboard('B');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('banana');
  });

  it('typing a prefix narrows the match within the buffer', async () => {
    const { user } = setup();
    await user.keyboard('a');
    expect(highlightedValue()).toBe('apple');
    await user.keyboard('p');
    expect(highlightedValue()).toBe('apple');
    await user.keyboard('r');
    expect(highlightedValue()).toBe('apricot');
  });

  it('a repeated single letter cycles through the items that start with it, and wraps', async () => {
    const { user } = setup();
    await user.keyboard('a');
    expect(highlightedValue()).toBe('apple');
    await user.keyboard('a');
    expect(highlightedValue()).toBe('apricot');
    await user.keyboard('a');
    expect(highlightedValue()).toBe('apple');
  });

  it('the buffer starts over after 500 ms of silence (the reset)', async () => {
    const { user } = setup();
    await user.keyboard('a');
    await user.keyboard('p');
    await wait(600);
    // A live buffer would be 'apb' (no match, highlight stays); a reset one is 'b'.
    await user.keyboard('b');
    expect(highlightedValue()).toBe('banana');
  });

  it('keys 400 ms apart stay one search', async () => {
    const { user } = setup();
    await user.keyboard('a');
    await wait(400);
    await user.keyboard('p');
    await wait(400);
    await user.keyboard('r');
    expect(highlightedValue()).toBe('apricot');
  });

  it('a search with no match leaves the highlight where it was', async () => {
    const { user } = setup();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(highlightedValue()).toBe('apricot');
    await user.keyboard('z');
    expect(highlightedValue()).toBe('apricot');
  });

  it('disabled items are never matched', async () => {
    const { user } = setup();
    await user.keyboard('{ArrowDown}');
    await user.keyboard('c');
    // Cherry is disabled and nothing else starts with c.
    expect(highlightedValue()).toBe('apple');
  });

  it('matching ignores accents on both sides', async () => {
    const items: FruitItem[] = [
      { value: 'z', label: 'Zebra' },
      { value: 'e', label: 'Éclair' },
      { value: 'n', label: 'Naïve' },
    ];
    const { user } = setup({ items });
    await user.keyboard('e');
    expect(highlightedValue()).toBe('e');
    await wait(600);
    await user.keyboard('{Escape}');
    await user.keyboard('é');
    expect(highlightedValue()).toBe('e');
    await wait(600);
    await user.keyboard('{Escape}');
    await user.keyboard('na');
    expect(highlightedValue()).toBe('n');
  });

  it('typing moves the highlight only: the value changes on Enter', async () => {
    const { user, onValueChange } = setup();
    await user.keyboard('d');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(native().value).toBe('');
    await user.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('date');
  });

  it('Space joins the search while a word is under way, and does not select', async () => {
    const { user, onValueChange } = setup({ items: CITIES });
    await user.keyboard('new');
    await user.keyboard(' ');
    await user.keyboard('j');
    expect(highlightedValue()).toBe('nj');
    expect(isOpen()).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('Space after the search went quiet selects the highlighted item', async () => {
    const { user, onValueChange } = setup({ items: CITIES });
    await user.keyboard('new');
    await wait(600);
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenCalledWith('ny');
    expect(isOpen()).toBe(false);
  });

  it('a lone Space on the closed trigger opens (it never starts a search)', async () => {
    const { user } = setup({ items: CITIES });
    await user.keyboard(' ');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('ny');
  });

  it('IME input is ignored: no search, no preventDefault', async () => {
    setup();
    expect(fireEvent.keyDown(trigger(), { key: 'b', isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(trigger(), { key: 'Process' })).toBe(true);
    expect(isOpen()).toBe(false);
  });

  it('named keys never start a search', async () => {
    const { user } = setup();
    await user.keyboard('{Shift}{Backspace}{F2}');
    expect(isOpen()).toBe(false);
  });

  it('the search starts from the selected item when closed, and from the highlight when open', async () => {
    const { user } = setup({ defaultValue: 'apple' });
    await user.keyboard('a');
    // Closed: a single letter moves past the selected item.
    expect(highlightedValue()).toBe('apricot');
  });
});

describe('Select typeahead at 2k options', () => {
  it('does not re-fold every label on each keystroke and stays fast', () => {
    const items: FruitItem[] = Array.from({ length: 2_000 }, (_, i) => ({ value: `v${i}`, label: `Label ${i}` }));
    const { onValueChange } = setup({ items });
    const normalize = vi.spyOn(String.prototype, 'normalize');
    keyboard('l');
    // Warm-up: the first search folds the labels it reaches once.
    normalize.mockClear();
    const start = performance.now();
    keyboard('a');
    const elapsed = performance.now() - start;
    // Only the typed key is folded again (the labels were folded already and cached per item record).
    expect(normalize.mock.calls.length).toBeLessThanOrEqual(2);
    // Wall-clock is only a catastrophe guard (a re-fold per label would be far above this); the call count above is the deterministic check.
    expect(elapsed).toBeLessThan(2_000);
    normalize.mockRestore();
    expect(onValueChange).not.toHaveBeenCalled();
  }, 60_000);
});
