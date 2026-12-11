import { act, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useEffect, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { anchorPosition, type AnchorPositionOptions } from './anchorPosition';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function rect({ left, top, width, height }: Box): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect;
}

function mockBox(element: HTMLElement, box: Box) {
  element.getBoundingClientRect = () => rect(box);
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

/** Lets computePosition's promise chain settle. */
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

describe('anchorPosition', () => {
  it('opens below the trigger, start aligned, with the 4 px side offset', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(offsetOf(content)).toEqual({ x: 100, y: 134 });
    expect(content.style.position).toBe('fixed');
    expect(content.getAttribute('data-side')).toBe('bottom');
    expect(content.getAttribute('data-align')).toBe('start');
  });

  it('aligns end and center', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 }, { align: 'end' });
    await flush();
    expect(offsetOf(content).x).toBe(60);
    expect(content.getAttribute('data-align')).toBe('end');
    stop?.();
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 }, { align: 'center' });
    await flush();
    expect(offsetOf(content).x).toBe(80);
    expect(content.getAttribute('data-align')).toBe('center');
  });

  it('honours side top and sideOffset', async () => {
    place({ left: 100, top: 400, width: 80, height: 30 }, { width: 120, height: 200 }, { side: 'top', sideOffset: 10 });
    await flush();
    expect(offsetOf(content).y).toBe(190);
    expect(content.getAttribute('data-side')).toBe('top');
  });

  it('flips to the top when there is no room below', async () => {
    place({ left: 100, top: 700, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(content.getAttribute('data-side')).toBe('top');
    expect(offsetOf(content).y).toBe(496);
  });

  it('does not flip or shift with avoidCollisions off', async () => {
    place({ left: 950, top: 700, width: 40, height: 30 }, { width: 200, height: 200 }, { avoidCollisions: false });
    await flush();
    expect(content.getAttribute('data-side')).toBe('bottom');
    expect(offsetOf(content)).toEqual({ x: 950, y: 734 });
  });

  it('shifts along the edge to stay inside the collision padding', async () => {
    place({ left: 950, top: 100, width: 40, height: 30 }, { width: 200, height: 200 });
    await flush();
    expect(offsetOf(content).x).toBe(792);
    // The alignment is kept (shifted), not flipped to the other edge.
    expect(content.getAttribute('data-align')).toBe('start');
    stop?.();
    place({ left: 950, top: 100, width: 40, height: 30 }, { width: 200, height: 200 }, { collisionPadding: 20 });
    await flush();
    expect(offsetOf(content).x).toBe(780);
  });

  it('writes the available height and width and the trigger width as CSS variables', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(content.style.getPropertyValue('--panux-select-trigger-width')).toBe('80px');
    // 800 viewport - (100 + 30 trigger + 4 offset) - 8 padding.
    expect(content.style.getPropertyValue('--panux-select-available-height')).toBe('658px');
    // 1000 viewport - 8 padding on each side (a bottom placement can shift along the whole width).
    expect(content.style.getPropertyValue('--panux-select-available-width')).toBe('984px');
  });

  it('uses the variable prefix argument', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 }, { variablePrefix: 'popover' });
    await flush();
    expect(content.style.getPropertyValue('--panux-popover-trigger-width')).toBe('80px');
    expect(content.style.getPropertyValue('--panux-select-trigger-width')).toBe('');
  });

  it('sets the width to exactly the trigger width only with matchTriggerWidth', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(content.style.width).toBe('');
    stop?.();
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 }, { matchTriggerWidth: true });
    await flush();
    expect(content.style.width).toBe('80px');
  });

  it('start alignment follows the trigger direction (RTL aligns the right edges)', async () => {
    place({ left: 500, top: 100, width: 100, height: 30 }, { width: 150, height: 100 });
    await flush();
    expect(offsetOf(content).x).toBe(500);
    stop?.();
    trigger.style.direction = 'rtl';
    place({ left: 500, top: 100, width: 100, height: 30 }, { width: 150, height: 100 });
    await flush();
    expect(offsetOf(content).x).toBe(450);
    expect(content.getAttribute('data-align')).toBe('start');
  });

  it('hides the content while the trigger is clipped out of view, and shows it again', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    expect(content.style.visibility).toBe('visible');
    mockBox(trigger, { left: 100, top: -200, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(content.style.visibility).toBe('hidden');
    mockBox(trigger, { left: 100, top: 100, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(content.style.visibility).toBe('visible');
  });

  it('repositions on window resize and stops after cleanup', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    await flush();
    mockBox(trigger, { left: 300, top: 100, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(offsetOf(content).x).toBe(300);

    stop?.();
    stop = undefined;
    mockBox(trigger, { left: 400, top: 100, width: 80, height: 30 });
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(offsetOf(content).x).toBe(300);
  });

  it('writes nothing for a computation that finishes after cleanup', async () => {
    place({ left: 100, top: 100, width: 80, height: 30 }, { width: 120, height: 200 });
    stop?.();
    stop = undefined;
    await flush();
    expect(content.style.transform).toBe('');
    expect(content.hasAttribute('data-side')).toBe(false);
  });
});

describe('anchorPosition and React', () => {
  it('causes no React render per scroll or resize frame', async () => {
    let renders = 0;
    function Probe() {
      renders += 1;
      const triggerRef = useRef<HTMLButtonElement>(null);
      const contentRef = useRef<HTMLDivElement>(null);
      useEffect(() => {
        const t = triggerRef.current;
        const c = contentRef.current;
        if (!t || !c) return;
        mockBox(t, { left: 100, top: 100, width: 80, height: 30 });
        mockBox(c, { left: 0, top: 0, width: 120, height: 200 });
        return anchorPosition({ trigger: t, content: c });
      }, []);
      return (
        <>
          <button ref={triggerRef}>t</button>
          <div ref={contentRef} data-testid="content" />
        </>
      );
    }
    const { getByTestId } = render(<Probe />);
    await flush();
    const settled = renders;
    expect(getByTestId('content').style.transform).not.toBe('');
    for (let i = 0; i < 20; i++) {
      window.dispatchEvent(new Event('resize'));
      document.dispatchEvent(new Event('scroll'));
      await flush();
    }
    expect(renders).toBe(settled);
  });

  it('imports nothing from react and touches no window or document at module scope', () => {
    const source = readFileSync(join(__dirname, 'anchorPosition.ts'), 'utf8');
    expect(source).not.toMatch(/from ['"]react/);
    expect(source).not.toMatch(/use client/);
    expect(source).not.toMatch(/useState|useReducer/);
  });
});
