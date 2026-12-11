import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { anchorPosition, type AnchorPositionOptions } from './anchorPosition';

/*
 * Edge cases of the positioning wrapper that anchorPosition.test.tsx does not
 * pin: flipping from the top, right-to-left with `align: end`, the available
 * height after a flip (what Select's default max-height is capped by), a
 * list too tall for both sides, fractional coordinates, an ancestor scroll,
 * and a double cleanup.
 */

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function mockBox(element: HTMLElement, box: Box) {
  const rect = {
    x: box.left,
    y: box.top,
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    right: box.left + box.width,
    bottom: box.top + box.height,
    toJSON: () => ({}),
  } as DOMRect;
  element.getBoundingClientRect = () => rect;
  Object.defineProperty(element, 'offsetWidth', { configurable: true, value: box.width });
  Object.defineProperty(element, 'offsetHeight', { configurable: true, value: box.height });
}

function setViewport(width: number, height: number) {
  const html = document.documentElement;
  Object.defineProperty(html, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(html, 'clientHeight', { configurable: true, value: height });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function offsetOf(content: HTMLElement): { x: number; y: number } {
  const match = /translate3d\((-?\d+)px, (-?\d+)px/.exec(content.style.transform);
  if (!match) throw new Error(`no transform written: "${content.style.transform}"`);
  return { x: Number(match[1]), y: Number(match[2]) };
}

let trigger: HTMLButtonElement;
let content: HTMLDivElement;
let stop: (() => void) | undefined;

function place(
  triggerBox: Box,
  contentSize: { width: number; height: number },
  options: Partial<AnchorPositionOptions> = {},
) {
  mockBox(trigger, triggerBox);
  mockBox(content, { left: 0, top: 0, ...contentSize });
  stop = anchorPosition({ trigger, content, ...options });
}

beforeEach(() => {
  trigger = document.createElement('button');
  content = document.createElement('div');
  document.body.append(trigger, content);
  setViewport(1000, 800);
});

afterEach(() => {
  stop?.();
  stop = undefined;
  trigger.remove();
  content.remove();
});

describe('anchorPosition edge cases', () => {
  it('side top flips to the bottom when there is no room above', async () => {
    place({ left: 100, top: 40, width: 80, height: 30 }, { width: 120, height: 200 }, { side: 'top' });
    await flush();
    expect(content.getAttribute('data-side')).toBe('bottom');
    expect(offsetOf(content).y).toBe(74);
  });

  it('with avoidCollisions off, side top stays on top and may leave the viewport', async () => {
    place(
      { left: 100, top: 40, width: 80, height: 30 },
      { width: 120, height: 200 },
      { side: 'top', avoidCollisions: false },
    );
    await flush();
    expect(content.getAttribute('data-side')).toBe('top');
    expect(offsetOf(content).y).toBe(40 - 4 - 200);
  });

  it('RTL with align end aligns the LEFT edges (end follows the trigger direction)', async () => {
    trigger.style.direction = 'rtl';
    place({ left: 500, top: 100, width: 100, height: 30 }, { width: 150, height: 100 }, { align: 'end' });
    await flush();
    expect(offsetOf(content).x).toBe(500);
    expect(content.getAttribute('data-align')).toBe('end');
  });

  it('LTR with align end aligns the RIGHT edges', async () => {
    place({ left: 500, top: 100, width: 100, height: 30 }, { width: 150, height: 100 }, { align: 'end' });
    await flush();
    expect(offsetOf(content).x).toBe(450);
  });

  it('RTL near the left viewport edge shifts right instead of leaving the screen', async () => {
    trigger.style.direction = 'rtl';
    // start (right-aligned) would put a 300-wide list at x = 40 + 60 - 300 = -200.
    place({ left: 40, top: 100, width: 60, height: 30 }, { width: 300, height: 100 });
    await flush();
    expect(offsetOf(content).x).toBe(8);
  });

  it('writes the available height of the side it actually used after a flip', async () => {
    place({ left: 100, top: 500, width: 80, height: 30 }, { width: 120, height: 400 });
    await flush();
    expect(content.getAttribute('data-side')).toBe('top');
    // Room above: 500 - 4 offset - 8 padding. The list is not given more than fits.
    expect(content.style.getPropertyValue('--panux-select-available-height')).toBe('488px');
  });

  it('a list too tall for both sides goes to the side with more room', async () => {
    place({ left: 100, top: 300, width: 80, height: 30 }, { width: 120, height: 700 });
    await flush();
    expect(content.getAttribute('data-side')).toBe('bottom');
    expect(content.style.getPropertyValue('--panux-select-available-height')).toBe('458px');
    stop?.();
    place({ left: 100, top: 480, width: 80, height: 30 }, { width: 120, height: 700 });
    await flush();
    expect(content.getAttribute('data-side')).toBe('top');
  });

  it('rounds fractional coordinates to whole pixels (no blurry text)', async () => {
    place({ left: 100.4, top: 100.2, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(content.style.transform).toBe('translate3d(100px, 134px, 0)');
  });

  it('follows an ancestor scroll without any resize event', async () => {
    const scroller = document.createElement('div');
    scroller.style.overflow = 'auto';
    document.body.append(scroller);
    scroller.append(trigger);
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(offsetOf(content).y).toBe(134);
    mockBox(trigger, { left: 100, top: 160, width: 80, height: 30 });
    scroller.dispatchEvent(new Event('scroll'));
    await flush();
    expect(offsetOf(content).y).toBe(194);
    scroller.remove();
  });

  it('a second cleanup call is harmless', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    const cleanup = stop as () => void;
    cleanup();
    expect(() => cleanup()).not.toThrow();
    stop = undefined;
  });
});
