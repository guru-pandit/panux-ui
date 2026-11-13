import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { visuallyHiddenStyle } from '../VisuallyHidden/visuallyHiddenStyle';
import { announce } from './announce';

const KEY = Symbol.for('@panux-ui/core/announce@1');

function root(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-panux-announcer]');
}
function region(politeness: 'polite' | 'assertive'): HTMLElement {
  const el = root()?.querySelector<HTMLElement>(`[aria-live="${politeness}"]`);
  if (!el) throw new Error(`no ${politeness} region`);
  return el;
}

describe('announce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    // Removing the node is the reset: announce() recreates a detached root.
    document.body.innerHTML = '';
    delete (globalThis as Record<symbol, unknown>)[KEY];
  });

  it('creates nothing until it is called, then creates exactly one root', () => {
    expect(root()).toBeNull();
    announce('one');
    announce('two', { politeness: 'assertive' });
    announce('three');
    expect(document.querySelectorAll('[data-panux-announcer]')).toHaveLength(1);
    expect(root()?.parentElement).toBe(document.body);
  });

  it('builds a polite and an assertive atomic region with no role', () => {
    announce('hi');
    expect(root()?.children).toHaveLength(2);
    expect(region('polite').getAttribute('aria-atomic')).toBe('true');
    expect(region('assertive').getAttribute('aria-atomic')).toBe('true');
    for (const el of [root() as HTMLElement, region('polite'), region('assertive')]) {
      expect(el.hasAttribute('role')).toBe(false);
    }
  });

  it('hides the root visually through the CSSOM', () => {
    announce('hi');
    const el = root() as HTMLElement;
    expect(el.style.position).toBe('absolute');
    expect(el.style.width).toBe('1px');
    expect(el.style.height).toBe('1px');
    expect(el.style.overflow).toBe('hidden');
    expect(el.style.whiteSpace).toBe('nowrap');
    expect(el.style.margin).toBe('-1px');
  });

  it('hides the root with every property of the shared visuallyHiddenStyle constant', () => {
    announce('hi');
    const el = root() as HTMLElement;
    for (const [property, value] of Object.entries(visuallyHiddenStyle)) {
      expect((el.style as unknown as Record<string, string>)[property], property).toBe(value);
    }
  });

  it('writes the message only after 100 ms', () => {
    announce('hello');
    expect(region('polite').textContent).toBe('');
    vi.advanceTimersByTime(99);
    expect(region('polite').textContent).toBe('');
    vi.advanceTimersByTime(1);
    expect(region('polite').textContent).toBe('hello');
  });

  it('empties the region before writing the next message (clear-then-set)', () => {
    announce('first');
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('first');
    announce('second');
    expect(region('polite').textContent).toBe('');
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('second');
  });

  it('re-announces an identical message: the region is emptied, then refilled', () => {
    announce('same');
    vi.advanceTimersByTime(100);
    const el = region('polite');
    const observer = new MutationObserver(() => {});
    observer.observe(el, { childList: true });
    announce('same');
    vi.advanceTimersByTime(100);
    const records = observer.takeRecords();
    observer.disconnect();
    // One removal of the old text node, then one addition of the new one.
    expect(records.map((r) => [r.removedNodes.length, r.addedNodes.length])).toEqual([
      [1, 0],
      [0, 1],
    ]);
    expect(el.textContent).toBe('same');
  });

  it('clears the message after clearAfter ms (7000 by default)', () => {
    announce('bye');
    vi.advanceTimersByTime(100 + 6999);
    expect(region('polite').textContent).toBe('bye');
    vi.advanceTimersByTime(1);
    expect(region('polite').textContent).toBe('');
  });

  it('honours a custom clearAfter', () => {
    announce('short', { clearAfter: 500 });
    vi.advanceTimersByTime(100 + 499);
    expect(region('polite').textContent).toBe('short');
    vi.advanceTimersByTime(1);
    expect(region('polite').textContent).toBe('');
  });

  it.each([0, Infinity, -1, -Infinity, Number.NaN, 2_147_483_648, 1e12])(
    'never auto-clears when clearAfter is %s',
    (value) => {
      announce('stay', { clearAfter: value });
      vi.advanceTimersByTime(10 * 60 * 1000);
      expect(region('polite').textContent).toBe('stay');
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('still clears at the largest allowed delay, 2147483647 ms', () => {
    announce('long', { clearAfter: 2_147_483_647 });
    vi.advanceTimersByTime(100 + 2_147_483_646);
    expect(region('polite').textContent).toBe('long');
    vi.advanceTimersByTime(1);
    expect(region('polite').textContent).toBe('');
  });

  it('does not let an older clear timer wipe a newer message', () => {
    announce('old', { clearAfter: 1000 });
    vi.advanceTimersByTime(100 + 900);
    announce('new', { clearAfter: 5000 });
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('new');
    vi.advanceTimersByTime(2000); // the old 1000 ms timer would have fired by now
    expect(region('polite').textContent).toBe('new');
    vi.advanceTimersByTime(3000);
    expect(region('polite').textContent).toBe('');
  });

  it('a clear timer leaves the region alone when it no longer holds its message', () => {
    announce('mine', { clearAfter: 1000 });
    vi.advanceTimersByTime(100);
    region('polite').textContent = 'someone else';
    vi.advanceTimersByTime(1000);
    expect(region('polite').textContent).toBe('someone else');
  });

  it('a newer announce cancels the pending write of an older one', () => {
    announce('first');
    vi.advanceTimersByTime(50);
    announce('second');
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('second');
  });

  it('keeps the polite and assertive regions independent', () => {
    announce('calm', { politeness: 'polite' });
    announce('urgent', { politeness: 'assertive' });
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('calm');
    expect(region('assertive').textContent).toBe('urgent');
    announce('calmer');
    expect(region('polite').textContent).toBe('');
    expect(region('assertive').textContent).toBe('urgent');
  });

  it('defaults to polite', () => {
    announce('default');
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('default');
    expect(region('assertive').textContent).toBe('');
  });

  it('recreates the root when it was removed from the document', () => {
    announce('a');
    const first = root();
    document.body.innerHTML = '';
    expect(root()).toBeNull();
    announce('b');
    vi.advanceTimersByTime(100);
    expect(root()).not.toBeNull();
    expect(root()).not.toBe(first);
    expect(document.querySelectorAll('[data-panux-announcer]')).toHaveLength(1);
    expect(region('polite').textContent).toBe('b');
  });

  it('shares one root across separately loaded copies of the module (globalThis key)', async () => {
    vi.resetModules();
    const a = await import('./announce');
    vi.resetModules();
    const b = await import('./announce');
    expect(a).not.toBe(b);
    a.announce('from a');
    b.announce('from b', { politeness: 'assertive' });
    expect(document.querySelectorAll('[data-panux-announcer]')).toHaveLength(1);
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('from a');
    expect(region('assertive').textContent).toBe('from b');
  });

  // Gap tests (Phase 3 review): the final text alone cannot tell "cancelled" from "overwritten".
  it('a newer announce cancels the older pending write: the older message is never written, not even briefly', () => {
    announce('first');
    vi.advanceTimersByTime(50);
    announce('second');
    vi.advanceTimersByTime(60); // t=110: the first message's write would have fired at t=100
    expect(region('polite').textContent).toBe('');
    vi.advanceTimersByTime(40);
    expect(region('polite').textContent).toBe('second');
  });

  it('a newer announce cancels the older pending clear timer (one timer left, not two)', () => {
    announce('first', { clearAfter: 1000 });
    vi.advanceTimersByTime(100); // written; clear timer pending
    expect(vi.getTimerCount()).toBe(1);
    announce('second', { clearAfter: 1000 });
    // old clear cancelled, new write pending
    expect(vi.getTimerCount()).toBe(1);
  });

  it('recreating a removed root cancels the timers still pending on the old regions', () => {
    announce('old', { clearAfter: 1000 });
    expect(vi.getTimerCount()).toBe(1); // pending write
    document.body.innerHTML = '';
    announce('new', { clearAfter: 1000 });
    expect(vi.getTimerCount()).toBe(1); // only the new write
    vi.advanceTimersByTime(100);
    expect(region('polite').textContent).toBe('new');
  });
});
