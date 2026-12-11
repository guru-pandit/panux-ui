import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rect, SegmentedFixture } from './segmentedControlTestUtils';

const START = '--panux-segmented-control-indicator-start';
const SIZE = '--panux-segmented-control-indicator-size';

/** Geometry of the mocked layout: a 300x40 root at (100, 50) and three 100-wide items. */
let geometry: Record<string, DOMRect>;
let observers: MockResizeObserver[];

class MockResizeObserver {
  observed = new Set<Element>();
  constructor(public callback: () => void) {
    observers.push(this);
  }
  observe(target: Element) {
    this.observed.add(target);
  }
  unobserve(target: Element) {
    this.observed.delete(target);
  }
  disconnect() {
    this.observed.clear();
  }
}

const indicator = () =>
  screen.getByTestId('root').querySelector('[data-panux-segmented-control-indicator]') as HTMLElement;

beforeEach(() => {
  observers = [];
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  geometry = {
    root: rect(100, 50, 300, 40),
    'item-a': rect(100, 50, 100, 40),
    'item-b': rect(200, 50, 100, 40),
    'item-c': rect(300, 50, 100, 40),
  };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const id = this.getAttribute('data-testid');
    return (id && geometry[id]) || rect(0, 0, 0, 0);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SegmentedControl indicator: measuring', () => {
  it('has no measure and no data-measured when nothing is selected', () => {
    render(<SegmentedFixture aria-label="g" name="n" />);
    expect(indicator()).not.toHaveAttribute('data-measured');
    expect(indicator().style.getPropertyValue(START)).toBe('');
    expect(indicator().style.getPropertyValue(SIZE)).toBe('');
  });

  it('is absent from the server markup: data-measured and the variables are not rendered by React', async () => {
    const { renderToString } = await import('react-dom/server');
    const html = renderToString(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    expect(html).toContain('data-panux-segmented-control-indicator');
    expect(html).not.toContain('data-measured');
    expect(html).not.toContain(START);
  });

  it('measures the checked item from the left edge in LTR (numeric)', () => {
    render(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    expect(indicator().style.getPropertyValue(START)).toBe('100px');
    expect(indicator().style.getPropertyValue(SIZE)).toBe('100px');
    expect(indicator()).toHaveAttribute('data-measured', '');
  });

  it('follows the selection to the new item', () => {
    const { rerender } = render(<SegmentedFixture aria-label="g" name="n" value="a" />);
    expect(indicator().style.getPropertyValue(START)).toBe('0px');
    rerender(<SegmentedFixture aria-label="g" name="n" value="c" />);
    expect(indicator().style.getPropertyValue(START)).toBe('200px');
    expect(indicator()).toHaveAttribute('data-measured', '');
  });

  it('measures from the inline-start (right) edge in RTL, not from the physical left', () => {
    const { rerender } = render(<SegmentedFixture aria-label="g" name="n" defaultValue="a" style={{ direction: 'rtl' }} />);
    // Item a is the rightmost in a mirrored layout: its mocked box is flush with the root's right edge.
    geometry['item-a'] = rect(300, 50, 100, 40);
    geometry['item-b'] = rect(200, 50, 100, 40);
    geometry['item-c'] = rect(100, 50, 100, 40);
    rerender(<SegmentedFixture aria-label="g" name="n" value="a" style={{ direction: 'rtl' }} />);
    expect(indicator().style.getPropertyValue(START)).toBe('0px');
    rerender(<SegmentedFixture aria-label="g" name="n" value="c" style={{ direction: 'rtl' }} />);
    // Measured from the right: root.right (400) - item-c.right (200) = 200; from the physical left it would be 0.
    expect(indicator().style.getPropertyValue(START)).toBe('200px');
    expect(indicator().style.getPropertyValue(SIZE)).toBe('100px');
  });

  it('measures along the block axis when vertical', () => {
    geometry = {
      root: rect(10, 20, 120, 150),
      'item-a': rect(10, 20, 120, 50),
      'item-b': rect(10, 70, 120, 50),
      'item-c': rect(10, 120, 120, 50),
    };
    render(<SegmentedFixture aria-label="g" name="n" defaultValue="c" orientation="vertical" />);
    expect(indicator().style.getPropertyValue(START)).toBe('100px');
    expect(indicator().style.getPropertyValue(SIZE)).toBe('50px');
  });

  it('removes the measure when the selection is cleared or the item has no box', () => {
    const { rerender } = render(<SegmentedFixture aria-label="g" name="n" value="a" />);
    expect(indicator()).toHaveAttribute('data-measured');
    rerender(<SegmentedFixture aria-label="g" name="n" value="" />);
    expect(indicator()).not.toHaveAttribute('data-measured');
    expect(indicator().style.getPropertyValue(START)).toBe('');
    rerender(<SegmentedFixture aria-label="g" name="n" value="a" />);
    geometry['item-a'] = rect(0, 0, 0, 0);
    rerender(<SegmentedFixture aria-label="g" name="n" value="a" data-x="1" />);
    expect(indicator()).not.toHaveAttribute('data-measured');
  });

  it('does not touch state: a resize re-measures without rendering', () => {
    const renders = vi.fn();
    const Probe = () => {
      renders();
      return <SegmentedFixture aria-label="g" name="n" defaultValue="a" />;
    };
    render(<Probe />);
    const before = renders.mock.calls.length;
    geometry['item-a'] = rect(100, 50, 140, 40);
    act(() => observers.forEach((observer) => observer.callback()));
    expect(renders.mock.calls.length).toBe(before);
    expect(indicator().style.getPropertyValue(SIZE)).toBe('140px');
  });
});

describe('SegmentedControl indicator: resize and fonts', () => {
  it('re-measures when a ResizeObserver fires', () => {
    render(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    expect(indicator().style.getPropertyValue(START)).toBe('100px');
    geometry['item-b'] = rect(250, 50, 80, 40);
    act(() => observers.forEach((observer) => observer.callback()));
    expect(indicator().style.getPropertyValue(START)).toBe('150px');
    expect(indicator().style.getPropertyValue(SIZE)).toBe('80px');
  });

  it('observes the root and the checked item, and moves the item observation with the selection', () => {
    const { rerender } = render(<SegmentedFixture aria-label="g" name="n" value="a" />);
    const observer = observers[0]!;
    expect(observer.observed.has(screen.getByTestId('root'))).toBe(true);
    expect(observer.observed.has(screen.getByTestId('item-a'))).toBe(true);
    rerender(<SegmentedFixture aria-label="g" name="n" value="b" />);
    expect(observer.observed.has(screen.getByTestId('item-a'))).toBe(false);
    expect(observer.observed.has(screen.getByTestId('item-b'))).toBe(true);
  });

  it('disconnects on unmount and ignores a late callback', () => {
    const { unmount } = render(<SegmentedFixture aria-label="g" name="n" defaultValue="a" />);
    const observer = observers[0]!;
    unmount();
    expect(observer.observed.size).toBe(0);
    expect(() => observer.callback()).not.toThrow();
  });

  it('re-measures when the web fonts finish loading', async () => {
    let resolveReady!: () => void;
    const listeners = new Map<string, () => void>();
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        ready: new Promise<void>((resolve) => {
          resolveReady = resolve;
        }),
        addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
        removeEventListener: (type: string) => listeners.delete(type),
      },
    });
    try {
      render(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
      geometry['item-b'] = rect(220, 50, 90, 40);
      await act(async () => {
        resolveReady();
        await Promise.resolve();
      });
      expect(indicator().style.getPropertyValue(START)).toBe('120px');
      geometry['item-b'] = rect(230, 50, 90, 40);
      act(() => listeners.get('loadingdone')?.());
      expect(indicator().style.getPropertyValue(START)).toBe('130px');
    } finally {
      delete (document as unknown as { fonts?: unknown }).fonts;
    }
  });

  it('works without ResizeObserver (older environments): measures once, no throw', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    render(<SegmentedFixture aria-label="g" name="n" defaultValue="b" />);
    expect(indicator().style.getPropertyValue(START)).toBe('100px');
  });
});
