import { announce } from '@panux-ui/core/announce';
import { visuallyHiddenStyle } from '@panux-ui/core/visually-hidden';
import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as AnnounceModule from './Announce';
import { Announce } from './Announce';

afterEach(() => {
  vi.useRealTimers();
});

describe('Announce', () => {
  it('renders a polite region as role="status", aria-atomic, with no aria-live override', () => {
    const { container } = render(<Announce>Saved</Announce>);
    const region = container.firstElementChild as HTMLElement;
    expect(region.tagName).toBe('SPAN');
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).not.toHaveAttribute('aria-live');
  });

  it('renders an assertive region as aria-live="assertive" without role="alert"', () => {
    const { container } = render(<Announce politeness="assertive">Failed</Announce>);
    const region = container.firstElementChild as HTMLElement;
    expect(region).toHaveAttribute('aria-live', 'assertive');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).not.toHaveAttribute('role');
  });

  it('defaults politeness to polite when passed undefined', () => {
    const { container } = render(<Announce politeness={undefined}>x</Announce>);
    expect(container.firstElementChild).toHaveAttribute('role', 'status');
  });

  it('cannot have its live-region attributes overridden by DOM props', () => {
    const { container } = render(
      <Announce {...({ role: 'alert', 'aria-live': 'off', 'aria-atomic': 'false' } as object)}>
        x
      </Announce>,
    );
    const region = container.firstElementChild as HTMLElement;
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).not.toHaveAttribute('aria-live');
  });

  it('is rendered even when the message is empty, so the region exists before it changes', () => {
    const { container } = render(<Announce>{''}</Announce>);
    expect(container.querySelector('[role="status"]')).toBeInTheDocument();
  });

  it('renders the region empty in the render commit and writes the message after mount', () => {
    // Server render: effects never run, so the markup is the pure render output.
    const markup = renderToString(<Announce>Saved</Announce>);
    expect(markup).toMatch(/<span[^>]*role="status"[^>]*><\/span>/);
    expect(markup).not.toContain('Saved');

    // Client: the same message is present once effects have flushed.
    const { container } = render(<Announce>Saved</Announce>);
    expect(container.firstElementChild).toHaveTextContent('Saved');
  });

  it('writes the new message when children change', () => {
    const { container, rerender } = render(<Announce>First</Announce>);
    expect(container.firstElementChild).toHaveTextContent('First');
    rerender(<Announce>Second</Announce>);
    expect(container.firstElementChild).toHaveTextContent('Second');
    expect(container.firstElementChild).not.toHaveTextContent('First');
  });

  describe('clearAfter', () => {
    it('clears the text after 7000 ms by default', () => {
      vi.useFakeTimers();
      const { container } = render(<Announce>Saved</Announce>);
      const region = container.firstElementChild as HTMLElement;
      act(() => {
        vi.advanceTimersByTime(6999);
      });
      expect(region).toHaveTextContent('Saved');
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(region).toBeEmptyDOMElement();
    });

    it('clears after a custom clearAfter', () => {
      vi.useFakeTimers();
      const { container } = render(<Announce clearAfter={100}>Saved</Announce>);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(container.firstElementChild).toBeEmptyDOMElement();
    });

    it.each([
      ['0', 0],
      ['Infinity', Infinity],
      ['a negative number', -5],
      ['NaN', Number.NaN],
    ])('never auto-clears when clearAfter is %s', (_label, value) => {
      vi.useFakeTimers();
      const { container } = render(<Announce clearAfter={value}>Saved</Announce>);
      act(() => {
        vi.advanceTimersByTime(10 * 60 * 1000);
      });
      expect(container.firstElementChild).toHaveTextContent('Saved');
    });

    it('keeps the delay at the 2147483647 maximum and treats anything above it as never', () => {
      vi.useFakeTimers();
      render(<Announce clearAfter={2_147_483_647}>Saved</Announce>);
      expect(vi.getTimerCount()).toBe(1);
      render(<Announce clearAfter={2_147_483_648}>Saved</Announce>);
      // Only the first region's timer is pending: above the maximum schedules none.
      expect(vi.getTimerCount()).toBe(1);
    });

    it('never fires a clear for a delay above 2147483647 even after a long wait', () => {
      vi.useFakeTimers();
      const { container } = render(<Announce clearAfter={2_147_483_648}>Saved</Announce>);
      act(() => {
        vi.advanceTimersByTime(60 * 1000);
      });
      expect(container.firstElementChild).toHaveTextContent('Saved');
      expect(vi.getTimerCount()).toBe(0);
    });

    // Drift guard: Announce mirrors core's `clearAfter` rule inline (core's
    // normalizeDelay is internal), so both must agree on whether a clear is
    // scheduled and whether the message is gone at 7000 ms.
    it.each([
      [undefined],
      [5000],
      [7000],
      [1],
      [0.5],
      [2_147_483_647],
      [2_147_483_648],
      [0],
      [-1],
      [Number.NaN],
      [Infinity],
      [-Infinity],
    ])('agrees with announce() on whether clearAfter=%s schedules a clear', (value) => {
      vi.useFakeTimers();
      const { container, unmount } = render(<Announce clearAfter={value}>Saved</Announce>);
      const reactPending = vi.getTimerCount();
      act(() => {
        vi.advanceTimersByTime(7000);
      });
      const reactCleared = container.firstElementChild?.textContent === '';
      unmount();

      document.body.innerHTML = '';
      announce('Saved', value === undefined ? {} : { clearAfter: value });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      const corePending = vi.getTimerCount();
      act(() => {
        vi.advanceTimersByTime(7000);
      });
      const region = document.querySelector('[aria-live="polite"]');
      const coreCleared = region?.textContent === '';
      document.body.innerHTML = '';

      expect(reactPending).toBe(corePending);
      expect(reactCleared).toBe(coreCleared);
    });

    it('restarts the clear timer when the message changes', () => {
      vi.useFakeTimers();
      const { container, rerender } = render(<Announce clearAfter={1000}>One</Announce>);
      act(() => {
        vi.advanceTimersByTime(800);
      });
      rerender(<Announce clearAfter={1000}>Two</Announce>);
      act(() => {
        vi.advanceTimersByTime(800);
      });
      expect(container.firstElementChild).toHaveTextContent('Two');
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(container.firstElementChild).toBeEmptyDOMElement();
    });

    it('cancels the pending clear on unmount', () => {
      vi.useFakeTimers();
      const { unmount } = render(<Announce>Saved</Announce>);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('forwards the ref to the span', () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Announce ref={ref}>x</Announce>);
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
  });

  it('forwards id, className and data-* attributes', () => {
    const { container } = render(
      <Announce id="a" className="custom" data-testid="region" data-foo="bar">
        x
      </Announce>,
    );
    const region = container.firstElementChild as HTMLElement;
    expect(region).toHaveAttribute('id', 'a');
    expect(region).toHaveClass('custom');
    expect(region).toHaveAttribute('data-testid', 'region');
    expect(region).toHaveAttribute('data-foo', 'bar');
  });

  it('is visually hidden through inline styles', () => {
    const { container } = render(<Announce>x</Announce>);
    const region = container.firstElementChild as HTMLElement;
    expect(region.style.position).toBe('absolute');
    expect(region.style.width).toBe('1px');
    expect(region.style.height).toBe('1px');
    expect(region.style.overflow).toBe('hidden');
    expect(region.style.clip).toMatch(/rect\(0(px)?, 0(px)?, 0(px)?, 0(px)?\)/);
    expect(region.style.whiteSpace).toBe('nowrap');
  });

  it('matches the shared visuallyHiddenStyle in @panux-ui/core', () => {
    const { container } = render(<Announce>x</Announce>);
    const region = container.firstElementChild as HTMLElement;
    // The local copy in Announce.tsx cannot import core's constant (size
    // budget), so every shared property must read back with the same value.
    for (const [property, value] of Object.entries(visuallyHiddenStyle)) {
      expect((region.style as unknown as Record<string, string>)[property]).toBe(value);
    }
    expect(region.style.length).toBeGreaterThanOrEqual(Object.keys(visuallyHiddenStyle).length);
  });

  it('re-applies every hiding property through the CSSOM after mount', () => {
    // Simulate a strict style-src CSP that dropped the server-rendered `style`
    // attribute: hydrate markup that has none, then every property must be
    // present on `el.style` once the layout effect has run.
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(<Announce>Saved</Announce>).replace(/ style="[^"]*"/, '');
    const region = container.firstElementChild as HTMLElement;
    expect(region.getAttribute('style')).toBeNull();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let root!: ReturnType<typeof hydrateRoot>;
    act(() => {
      root = hydrateRoot(container, <Announce>Saved</Announce>);
    });
    error.mockRestore();
    for (const [property, value] of Object.entries(visuallyHiddenStyle)) {
      expect((region.style as unknown as Record<string, string>)[property]).toBe(value);
    }
    act(() => root.unmount());
    container.remove();
  });

  it('keeps every hiding property after the effect even when a consumer style fights it', () => {
    const { container } = render(
      <Announce style={{ width: 500, clip: 'auto', position: 'static', border: '5px solid red' }}>
        x
      </Announce>,
    );
    const region = container.firstElementChild as HTMLElement;
    for (const [property, value] of Object.entries(visuallyHiddenStyle)) {
      expect((region.style as unknown as Record<string, string>)[property]).toBe(value);
    }
  });

  it('keeps a consumer style but never lets it un-hide the region', () => {
    const { container } = render(
      <Announce style={{ position: 'static', width: 500, overflow: 'visible', color: 'red' }}>
        x
      </Announce>,
    );
    const region = container.firstElementChild as HTMLElement;
    expect(region.style.color).toBe('red');
    expect(region.style.position).toBe('absolute');
    expect(region.style.width).toBe('1px');
    expect(region.style.overflow).toBe('hidden');
  });

  it('has no asChild surface: the module exports only Announce and a stray asChild never swaps the element', () => {
    expect(Object.keys(AnnounceModule).sort()).toEqual(['Announce']);
    const { container } = render(<Announce {...({ asChild: true } as object)}>x</Announce>);
    expect(container.firstElementChild?.tagName).toBe('SPAN');
  });
});
