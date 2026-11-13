import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLayers, isTopLayer, pushLayer, type Layer } from './layerStack';

const removers: Array<() => void> = [];
afterEach(() => {
  while (removers.length) removers.pop()!();
});

function make(overrides: Partial<Layer> = {}): Layer {
  return { contains: () => false, ...overrides };
}
function push(layer: Layer) {
  const remove = pushLayer(layer);
  removers.push(remove);
  return remove;
}

describe('layerStack', () => {
  it('orders layers by registration and reports the top one', () => {
    const a = make();
    const b = make();
    push(a);
    expect(isTopLayer(a)).toBe(true);
    push(b);
    expect(getLayers()).toEqual([a, b]);
    expect(isTopLayer(a)).toBe(false);
    expect(isTopLayer(b)).toBe(true);
  });

  it('removing a layer makes the next one top; the remover is idempotent', () => {
    const a = make();
    const b = make();
    push(a);
    const removeB = push(b);
    removeB();
    removeB();
    expect(getLayers()).toEqual([a]);
    expect(isTopLayer(a)).toBe(true);
    expect(isTopLayer(b)).toBe(false);
  });

  it('getLayers returns a copy', () => {
    push(make());
    const copy = getLayers() as Layer[];
    copy.length = 0;
    expect(getLayers()).toHaveLength(1);
  });

  it('registering the same layer object twice keeps one entry', () => {
    const a = make();
    push(a);
    push(a);
    expect(getLayers()).toEqual([a]);
  });

  it('isTopLayer is false when the stack is empty', () => {
    expect(isTopLayer(make())).toBe(false);
  });

  it('routes Escape to the top layer only', () => {
    const lower = make({ onEscape: vi.fn() });
    const upper = make({ onEscape: vi.fn() });
    push(lower);
    push(upper);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(upper.onEscape).toHaveBeenCalledTimes(1);
    expect(lower.onEscape).not.toHaveBeenCalled();
  });

  it('a layer without handlers is simply skipped', () => {
    push(make());
    expect(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    }).not.toThrow();
  });

  it('is one stack across two module instances (globalThis key), and one listener set', async () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    vi.resetModules();
    const first = await import('./layerStack');
    vi.resetModules();
    const second = await import('./layerStack');
    expect(second.pushLayer).not.toBe(first.pushLayer);

    const a = make();
    const b = make();
    const removeA = first.pushLayer(a);
    const removeB = second.pushLayer(b);
    expect(first.getLayers()).toEqual([a, b]);
    expect(second.getLayers()).toEqual([a, b]);
    expect(first.isTopLayer(b)).toBe(true);
    expect(add.mock.calls.filter((c) => c[2] === true)).toHaveLength(6);

    removeB();
    removeA(); // removed by the copy that did NOT install the listeners
    expect(remove.mock.calls.filter((c) => c[2] === true)).toHaveLength(6);
    expect(second.getLayers()).toEqual([]);
    add.mockRestore();
    remove.mockRestore();
  });
});

// Gap tests (Phase 3 review): the stack's own veto and Escape-guard rules, asserted
// without useDismissable, which re-implements both guards in its layer callbacks and
// so hid a regression in the stack itself from the layers suite.
describe('layerStack: press walk veto and Escape guards (stack level)', () => {
  function press(target: Element = document.body) {
    target.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' }),
    );
  }
  function escape(init: KeyboardEventInit = {}) {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }),
    );
  }

  it('a layer returning false from onPointerDownOutside stops the walk: the layers below it are not called', () => {
    const inside = document.createElement('div');
    document.body.appendChild(inside);
    const bottom = make({ contains: (t) => inside.contains(t), onPointerDownOutside: vi.fn() });
    const middle = make({ onPointerDownOutside: vi.fn() });
    const top = make({ onPointerDownOutside: vi.fn(() => false) });
    push(bottom);
    push(middle);
    push(top);
    press(inside);
    expect(top.onPointerDownOutside).toHaveBeenCalledTimes(1);
    expect(middle.onPointerDownOutside).not.toHaveBeenCalled();
    expect(bottom.onPointerDownOutside).not.toHaveBeenCalled();
    inside.remove();
  });

  it('any other return value (undefined, true) continues the walk down to the containing layer', () => {
    const inside = document.createElement('div');
    document.body.appendChild(inside);
    const bottom = make({ contains: (t) => inside.contains(t), onPointerDownOutside: vi.fn() });
    const middle = make({ onPointerDownOutside: vi.fn(() => true) });
    const top = make({ onPointerDownOutside: vi.fn(() => undefined) });
    push(bottom);
    push(middle);
    push(top);
    press(inside);
    expect(top.onPointerDownOutside).toHaveBeenCalledTimes(1);
    expect(middle.onPointerDownOutside).toHaveBeenCalledTimes(1);
    expect(bottom.onPointerDownOutside).not.toHaveBeenCalled(); // contains the press
    inside.remove();
  });

  it('when no layer contains the press only the top layer is called, even if it returns true', () => {
    const lower = make({ onPointerDownOutside: vi.fn() });
    const upper = make({ onPointerDownOutside: vi.fn(() => true) });
    push(lower);
    push(upper);
    press();
    expect(upper.onPointerDownOutside).toHaveBeenCalledTimes(1);
    expect(lower.onPointerDownOutside).not.toHaveBeenCalled();
  });

  it('ignores an Escape that was already default-prevented', () => {
    const layer = make({ onEscape: vi.fn() });
    push(layer);
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    event.preventDefault();
    document.dispatchEvent(event);
    expect(layer.onEscape).not.toHaveBeenCalled();
    escape();
    expect(layer.onEscape).toHaveBeenCalledTimes(1);
  });

  it('ignores Escape while an IME composes (isComposing and the Safari keyCode 229)', () => {
    const layer = make({ onEscape: vi.fn() });
    push(layer);
    escape({ isComposing: true });
    escape({ keyCode: 229 });
    expect(layer.onEscape).not.toHaveBeenCalled();
  });
});

describe('layerStack: a pending touch press', () => {
  function touchPress(target: Element) {
    target.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }),
    );
  }
  function click(target: Element) {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
  function node(parent: Element = document.body): HTMLElement {
    const el = document.createElement('button');
    parent.appendChild(el);
    return el;
  }

  it('is dropped by a key press: a keyboard-generated click afterwards does not dismiss', () => {
    const layer = make({ onPointerDownOutside: vi.fn() });
    push(layer);
    const outside = node();
    touchPress(outside); // the finger lands, then no click ever comes (long press, scroll without cancel)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    click(outside); // Enter on the (still focused) pressed button fires a click on the same element
    expect(layer.onPointerDownOutside).not.toHaveBeenCalled();
  });

  it('is dropped by a click whose target is unrelated to the press (a programmatic or keyboard click elsewhere)', () => {
    const layer = make({ onPointerDownOutside: vi.fn() });
    push(layer);
    touchPress(node());
    click(node());
    expect(layer.onPointerDownOutside).not.toHaveBeenCalled();
  });

  it('still fires for the click that lands on the pressed element, on its ancestor or on its descendant', () => {
    const layer = make({ onPointerDownOutside: vi.fn() });
    push(layer);
    const parent = node();
    const child = node(parent);
    touchPress(child);
    click(parent); // pointer moved slightly: the click target is the common ancestor
    expect(layer.onPointerDownOutside).toHaveBeenCalledTimes(1);
    touchPress(parent);
    click(child);
    expect(layer.onPointerDownOutside).toHaveBeenCalledTimes(2);
    touchPress(child);
    click(child);
    expect(layer.onPointerDownOutside).toHaveBeenCalledTimes(3);
  });
});
