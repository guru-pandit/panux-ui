import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  content,
  flush,
  mockBox,
  offsetOf,
  SelectFixture,
  setViewport,
  trigger,
} from './selectTestUtils';

beforeEach(() => {
  setViewport(1000, 800);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

type Props = Parameters<typeof SelectFixture>[0];

/** Renders the select, gives the trigger and the content boxes, opens it and lets the positioning settle. */
async function place(
  triggerBox: { left: number; top: number; width: number; height: number },
  contentSize: { width: number; height: number },
  props: Props = {},
) {
  render(<SelectFixture {...props} />);
  mockBox(trigger(), triggerBox);
  mockBox(content(), { left: 0, top: 0, ...contentSize });
  fireEvent.click(trigger());
  await flush();
}

describe('Select positioning (mocked rectangles)', () => {
  it('opens below the trigger, start aligned, 4 px away, with fixed positioning', async () => {
    await place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    expect(offsetOf(content())).toEqual({ x: 100, y: 134 });
    expect(content().style.position).toBe('fixed');
    expect(content()).toHaveAttribute('data-side', 'bottom');
    expect(content()).toHaveAttribute('data-align', 'start');
  });

  it('does not position while closed', async () => {
    render(<SelectFixture />);
    mockBox(trigger(), { left: 100, top: 100, width: 80, height: 30 });
    await flush();
    expect(content().style.transform).toBe('');
    expect(content().style.getPropertyValue('--panux-select-trigger-width')).toBe('');
  });

  it('flips to the top when there is no room below', async () => {
    await place({ left: 100, top: 700, width: 80, height: 30 }, { width: 120, height: 200 });
    expect(content()).toHaveAttribute('data-side', 'top');
    expect(offsetOf(content()).y).toBe(496);
  });

  it('stays on the bottom with avoidCollisions off', async () => {
    await place(
      { left: 100, top: 700, width: 80, height: 30 },
      { width: 120, height: 200 },
      { contentProps: { avoidCollisions: false } },
    );
    expect(content()).toHaveAttribute('data-side', 'bottom');
    expect(offsetOf(content()).y).toBe(734);
  });

  it('shifts along the edge to stay inside the collision padding', async () => {
    await place({ left: 950, top: 100, width: 40, height: 30 }, { width: 200, height: 200 });
    expect(offsetOf(content()).x).toBe(792);
    expect(content()).toHaveAttribute('data-align', 'start');
  });

  it('side top, align end and center, sideOffset', async () => {
    await place(
      { left: 100, top: 400, width: 80, height: 30 },
      { width: 120, height: 200 },
      { contentProps: { side: 'top', align: 'end', sideOffset: 10 } },
    );
    expect(content()).toHaveAttribute('data-side', 'top');
    expect(content()).toHaveAttribute('data-align', 'end');
    expect(offsetOf(content())).toEqual({ x: 60, y: 190 });
  });

  it('align center centres on the trigger', async () => {
    await place(
      { left: 100, top: 100, width: 80, height: 30 },
      { width: 120, height: 200 },
      { contentProps: { align: 'center' } },
    );
    expect(offsetOf(content()).x).toBe(80);
    expect(content()).toHaveAttribute('data-align', 'center');
  });

  it('writes the trigger width, the available height and the available width', async () => {
    await place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    expect(content().style.getPropertyValue('--panux-select-trigger-width')).toBe('80px');
    // 800 viewport - (100 + 30 + 4 offset) - 8 collision padding.
    expect(content().style.getPropertyValue('--panux-select-available-height')).toBe('658px');
    expect(content().style.getPropertyValue('--panux-select-available-width')).toBe('984px');
  });

  it('the available height shrinks near the bottom edge (collisionPadding is honoured)', async () => {
    await place(
      { left: 100, top: 100, width: 80, height: 30 },
      { width: 120, height: 200 },
      { contentProps: { collisionPadding: 20 } },
    );
    expect(content().style.getPropertyValue('--panux-select-available-height')).toBe('646px');
  });

  it('start alignment follows the trigger direction: RTL aligns the right edges', async () => {
    render(
      <div dir="rtl">
        <SelectFixture />
      </div>,
    );
    mockBox(trigger(), { left: 500, top: 100, width: 100, height: 30 });
    mockBox(content(), { left: 0, top: 0, width: 150, height: 100 });
    fireEvent.click(trigger());
    await flush();
    expect(offsetOf(content()).x).toBe(450);
    expect(content()).toHaveAttribute('data-align', 'start');
    expect(content()).toHaveAttribute('dir', 'rtl');
  });

  it('LTR start aligns the left edges', async () => {
    await place({ left: 500, top: 100, width: 100, height: 30 }, { width: 150, height: 100 });
    expect(offsetOf(content()).x).toBe(500);
  });

  it('matchTriggerWidth off writes no inline width', async () => {
    await place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    expect(content().style.width).toBe('');
  });

  it('matchTriggerWidth on sets the width to exactly the trigger width', async () => {
    await place(
      { left: 100, top: 100, width: 80, height: 30 },
      { width: 120, height: 200 },
      { contentProps: { matchTriggerWidth: true } },
    );
    expect(content().style.width).toBe('80px');
    expect(content().style.minWidth).toBe('');
  });

  it('follows the trigger when the window resizes, and hides while the trigger is out of view', async () => {
    await place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    mockBox(trigger(), { left: 300, top: 100, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(offsetOf(content()).x).toBe(300);
    mockBox(trigger(), { left: 300, top: -200, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(content().style.visibility).toBe('hidden');
  });

  it('stops following once closed', async () => {
    await place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    fireEvent.click(trigger());
    mockBox(trigger(), { left: 400, top: 100, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(offsetOf(content()).x).toBe(100);
  });
});

describe('Select maxHeight', () => {
  const variable = () => content().style.getPropertyValue('--panux-select-content-max-height');

  it('writes nothing by default (the styled layer owns the default)', () => {
    render(<SelectFixture />);
    expect(variable()).toBe('');
  });

  it('a number is pixels', () => {
    render(<SelectFixture contentProps={{ maxHeight: 320 }} />);
    expect(variable()).toBe('320px');
  });

  it('a string is a CSS length', () => {
    render(<SelectFixture contentProps={{ maxHeight: ' 20rem ' }} />);
    expect(variable()).toBe('20rem');
  });

  it.each(['calc(100vh - 2rem)', 'min(50vh, 400px)', '40%'])('accepts %s', (value) => {
    render(<SelectFixture contentProps={{ maxHeight: value }} />);
    expect(variable()).toBe(value);
  });

  it.each(['abc', '300', '', 'none', 'auto', 'inherit', 'px'])('rejects the string %j and keeps the default', (value) => {
    render(<SelectFixture contentProps={{ maxHeight: value }} />);
    expect(variable()).toBe('');
  });

  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])('rejects the number %s and keeps the default', (value) => {
    render(<SelectFixture contentProps={{ maxHeight: value }} />);
    expect(variable()).toBe('');
  });

  describe('the server-side fallback (no CSS.supports)', () => {
    beforeEach(() => {
      vi.stubGlobal('CSS', undefined);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each(['20rem', '40%', '.5em', '1.5rem', 'calc(100vh - 2rem)', 'min(50vh, 400px)'])('accepts %s', (value) => {
      render(<SelectFixture contentProps={{ maxHeight: value }} />);
      expect(variable()).toBe(value);
    });

    it.each([
      'calc(1px); background:url(x)',
      'calc(1px) } body { color: red',
      'calc(1px){}',
      `calc(${'1px + '.repeat(20)}1px)`,
      '1.',
      '1..5px',
    ])('rejects %j (a `;`, a brace, too long, or not a length)', (value) => {
      render(<SelectFixture contentProps={{ maxHeight: value }} />);
      expect(variable()).toBe('');
    });

    it('decides on a 40k-digit string without backtracking (the quadratic regex took about 2 s each; the bound only catches that)', () => {
      const digits = '1'.repeat(40_000);
      for (const value of [digits, `${digits}x`, `${digits}.${digits}`, `${'1.'.repeat(20_000)}`]) {
        const start = performance.now();
        render(<SelectFixture contentProps={{ maxHeight: value }} />).unmount();
        expect(performance.now() - start).toBeLessThan(1_000);
      }
    });
  });

  it('changing it updates the variable and removing it clears it', () => {
    const { rerender } = render(<SelectFixture contentProps={{ maxHeight: 200 }} />);
    expect(variable()).toBe('200px');
    rerender(<SelectFixture contentProps={{ maxHeight: '30vh' }} />);
    expect(variable()).toBe('30vh');
    rerender(<SelectFixture />);
    expect(variable()).toBe('');
  });
});

describe('Select viewport scrolling', () => {
  /** Boxes that move with the viewport's scrollTop, the way a real scrolled list does: a viewport 100 tall at top 100, items 40 tall. */
  function layout() {
    const viewport = document.querySelector('[role="listbox"]') as HTMLElement;
    mockBox(viewport, { left: 0, top: 100, width: 100, height: 100 });
    const items = [...document.querySelectorAll('[role="option"]')] as HTMLElement[];
    items.forEach((element, index) => {
      element.getBoundingClientRect = () =>
        ({
          left: 0,
          right: 100,
          width: 100,
          height: 40,
          top: 100 + index * 40 - viewport.scrollTop,
          bottom: 140 + index * 40 - viewport.scrollTop,
        }) as DOMRect;
    });
    return viewport;
  }

  it('reveals the highlighted item by setting scrollTop, never scrollIntoView', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      render(<SelectFixture defaultValue="elderberry" />);
      const viewport = layout();
      fireEvent.click(trigger());
      await flush();
      // The last item (index 5) sits at top 300 and bottom 340; the viewport ends at 200, so it scrolls by 140.
      expect(viewport.scrollTop).toBe(140);
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it('scrolls back up when the highlight moves above the visible part', async () => {
    render(<SelectFixture defaultValue="elderberry" />);
    const viewport = layout();
    fireEvent.click(trigger());
    await flush();
    expect(viewport.scrollTop).toBe(140);
    fireEvent.keyDown(trigger(), { key: 'Home' });
    await flush();
    expect(viewport.scrollTop).toBe(0);
  });

  it('does not scroll when the highlighted item is already fully visible', async () => {
    render(<SelectFixture defaultValue="apple" />);
    const viewport = layout();
    fireEvent.click(trigger());
    await flush();
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    await flush();
    expect(viewport.scrollTop).toBe(0);
  });
});
