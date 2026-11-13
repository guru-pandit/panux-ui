import { act, render, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useRef, type RefObject } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLayers } from '../layerStack/layerStack';
import { useDismissable, type UseDismissableOptions } from './useDismissable';

// Layer behaviour of useDismissable: nesting, excludeRefs, veto callbacks, touch,
// focus-outside, listener hygiene. The original five tests stay in useDismissable.test.ts.

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  document.body.innerHTML = '';
});

function el(tag = 'div'): HTMLElement {
  const node = document.createElement(tag);
  document.body.appendChild(node);
  return node;
}

/** Mounts a layer (in enable order) over `container` and returns its handles. */
function layer(options: Partial<UseDismissableOptions> = {}, container: HTMLElement = el()) {
  const onDismiss = vi.fn();
  const ref = { current: container } as RefObject<HTMLElement | null>;
  const result = renderHook(
    (props: Partial<UseDismissableOptions>) => useDismissable(ref, { onDismiss, ...props }),
    { initialProps: options },
  );
  cleanups.push(() => result.unmount());
  return { onDismiss, container, ref, ...result };
}

function pointerdown(target: Element, init: PointerEventInit = {}) {
  const event = new PointerEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    pointerType: 'mouse',
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function click(target: Element) {
  target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

function keydown(init: KeyboardEventInit) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  document.dispatchEvent(event);
  return event;
}

describe('useDismissable layers', () => {
  it('Escape closes only the top layer', async () => {
    const lower = layer();
    const upper = layer();
    const user = userEvent.setup();
    await user.keyboard('{Escape}');
    expect(upper.onDismiss).toHaveBeenCalledTimes(1);
    expect(lower.onDismiss).not.toHaveBeenCalled();
  });

  it('a press inside the lower layer closes only the layers above it', () => {
    const bottom = layer();
    const middle = layer();
    const top = layer();
    pointerdown(bottom.container);
    expect(top.onDismiss).toHaveBeenCalledTimes(1);
    expect(middle.onDismiss).toHaveBeenCalledTimes(1);
    expect(bottom.onDismiss).not.toHaveBeenCalled();
  });

  it('a press inside the top layer closes nothing', () => {
    const lower = layer();
    const upper = layer();
    pointerdown(upper.container);
    expect(upper.onDismiss).not.toHaveBeenCalled();
    expect(lower.onDismiss).not.toHaveBeenCalled();
  });

  it('a press outside every layer closes only the top layer', () => {
    const lower = layer();
    const upper = layer();
    pointerdown(el('button'));
    expect(upper.onDismiss).toHaveBeenCalledTimes(1);
    expect(lower.onDismiss).not.toHaveBeenCalled();
  });

  it('excludeRefs count as inside (the trigger does not dismiss)', () => {
    const trigger = el('button');
    const a = layer({ excludeRefs: [{ current: trigger }] });
    pointerdown(trigger);
    expect(a.onDismiss).not.toHaveBeenCalled();
    pointerdown(el('button'));
    expect(a.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('excludeRefs also protect against focus-outside dismissal', () => {
    const trigger = el('button');
    const a = layer({ excludeRefs: [{ current: trigger }] });
    act(() => trigger.focus());
    expect(a.onDismiss).not.toHaveBeenCalled();
  });

  it('focusin outside the top layer dismisses only the top layer', () => {
    const lower = layer();
    const upper = layer();
    const outside = el('button');
    act(() => outside.focus());
    expect(upper.onDismiss).toHaveBeenCalledTimes(1);
    expect(lower.onDismiss).not.toHaveBeenCalled();
  });

  it('focusin inside the top layer does not dismiss', () => {
    const inner = document.createElement('button');
    const container = el();
    container.appendChild(inner);
    const a = layer({}, container);
    act(() => inner.focus());
    expect(a.onDismiss).not.toHaveBeenCalled();
  });

  it('dismissOnFocusOutside={false} ignores focus changes', () => {
    const a = layer({ dismissOnFocusOutside: false });
    act(() => el('button').focus());
    expect(a.onDismiss).not.toHaveBeenCalled();
  });

  it('a real outside click dismisses once, not again for the focus it causes', async () => {
    const a = layer();
    const outside = el('button');
    const user = userEvent.setup();
    await user.click(outside);
    expect(a.onDismiss).toHaveBeenCalledTimes(1);
  });

  describe('touch', () => {
    it('a touch pointerdown alone does not dismiss; the click does', () => {
      const a = layer();
      const outside = el('button');
      pointerdown(outside, { pointerType: 'touch' });
      expect(a.onDismiss).not.toHaveBeenCalled();
      click(outside);
      expect(a.onDismiss).toHaveBeenCalledTimes(1);
    });

    it('a pointercancel (the browser turned the touch into a scroll) cancels the pending press', () => {
      const a = layer();
      const outside = el('button');
      pointerdown(outside, { pointerType: 'touch' });
      outside.dispatchEvent(
        new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch' }),
      );
      click(outside);
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('a click with no touch press before it does not dismiss', () => {
      const a = layer();
      click(el('button'));
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('a touch press inside the lower layer closes the layers above it at the click', () => {
      const bottom = layer();
      const top = layer();
      pointerdown(bottom.container, { pointerType: 'touch' });
      click(bottom.container);
      expect(top.onDismiss).toHaveBeenCalledTimes(1);
      expect(bottom.onDismiss).not.toHaveBeenCalled();
    });

    it('the focus change a touch tap causes does not dismiss a second time', () => {
      const a = layer();
      const outside = el('button');
      pointerdown(outside, { pointerType: 'touch' });
      outside.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }),
      );
      act(() => outside.focus());
      expect(a.onDismiss).not.toHaveBeenCalled();
      click(outside);
      expect(a.onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  describe('Escape guards and vetoes', () => {
    it('ignores Escape while an IME is composing', () => {
      const a = layer();
      keydown({ key: 'Escape', isComposing: true });
      keydown({ key: 'Escape', keyCode: 229 });
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('ignores a key event that was already default-prevented', () => {
      const a = layer();
      const stop = (e: Event) => e.preventDefault();
      window.addEventListener('keydown', stop, true);
      cleanups.push(() => window.removeEventListener('keydown', stop, true));
      keydown({ key: 'Escape' });
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('ignores other keys', () => {
      const a = layer();
      keydown({ key: 'Enter' });
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('onEscapeKeyDown can veto with preventDefault', () => {
      const a = layer({ onEscapeKeyDown: (e) => e.preventDefault() });
      keydown({ key: 'Escape' });
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('onEscapeKeyDown runs and lets the dismissal through when not vetoed', () => {
      const onEscapeKeyDown = vi.fn();
      const a = layer({ onEscapeKeyDown });
      keydown({ key: 'Escape' });
      expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
      expect(a.onDismiss).toHaveBeenCalledTimes(1);
    });

    it('onPointerDownOutside can veto with preventDefault', () => {
      const a = layer({ onPointerDownOutside: (e) => e.preventDefault() });
      pointerdown(el('button'));
      expect(a.onDismiss).not.toHaveBeenCalled();
    });

    it('a vetoed layer stops the walk: layers below it stay open', () => {
      const bottom = layer();
      const top = layer({ onPointerDownOutside: (e) => e.preventDefault() });
      pointerdown(bottom.container);
      expect(top.onDismiss).not.toHaveBeenCalled();
      expect(bottom.onDismiss).not.toHaveBeenCalled();
    });

    it('a touch veto applies at the click', () => {
      const a = layer({ onPointerDownOutside: (e) => e.preventDefault() });
      const outside = el('button');
      pointerdown(outside, { pointerType: 'touch' });
      click(outside);
      expect(a.onDismiss).not.toHaveBeenCalled();
    });
  });

  describe('lifecycle', () => {
    it('disabling a layer mid-stack removes it and the next one becomes top', () => {
      const lower = layer();
      const middle = layer();
      const upper = layer();
      middle.rerender({ enabled: false });
      expect(getLayers()).toHaveLength(2);
      upper.unmount();
      keydown({ key: 'Escape' });
      expect(lower.onDismiss).toHaveBeenCalledTimes(1);
      expect(middle.onDismiss).not.toHaveBeenCalled();
    });

    it('re-enabling puts the layer on top (order is enable order)', () => {
      const lower = layer({ enabled: false });
      const upper = layer();
      lower.rerender({ enabled: true });
      keydown({ key: 'Escape' });
      expect(lower.onDismiss).toHaveBeenCalledTimes(1);
      expect(upper.onDismiss).not.toHaveBeenCalled();
    });

    it('a disabled layer registers nothing', () => {
      layer({ enabled: false });
      expect(getLayers()).toHaveLength(0);
    });

    it('StrictMode double mount leaves exactly one entry', () => {
      const ref = { current: el() } as RefObject<HTMLElement | null>;
      const { unmount } = renderHook(() => useDismissable(ref, { onDismiss: () => {} }), {
        wrapper: StrictMode,
      });
      expect(getLayers()).toHaveLength(1);
      unmount();
      expect(getLayers()).toHaveLength(0);
    });

    it('known limitation: a child enabled in the same commit as its parent sits BELOW it', () => {
      const parentDismiss = vi.fn();
      const childDismiss = vi.fn();
      function Child() {
        const ref = useRef<HTMLDivElement>(null);
        useDismissable(ref, { onDismiss: childDismiss });
        return <div ref={ref} />;
      }
      function Parent() {
        const ref = useRef<HTMLDivElement>(null);
        useDismissable(ref, { onDismiss: parentDismiss });
        return (
          <div ref={ref}>
            <Child />
          </div>
        );
      }
      const { unmount } = render(<Parent />);
      cleanups.push(unmount);
      expect(getLayers()).toHaveLength(2);
      keydown({ key: 'Escape' });
      // Child effects run first, so the parent was registered last and is on top.
      expect(parentDismiss).toHaveBeenCalledTimes(1);
      expect(childDismiss).not.toHaveBeenCalled();
    });

    it('callbacks with fresh identities every render do not re-subscribe', () => {
      const add = vi.spyOn(document, 'addEventListener');
      const ref = { current: el() } as RefObject<HTMLElement | null>;
      const calls: string[] = [];
      const { rerender, unmount } = renderHook(
        ({ n }: { n: number }) =>
          useDismissable(ref, {
            onDismiss: () => calls.push(`d${n}`),
            onEscapeKeyDown: () => calls.push(`e${n}`),
            onPointerDownOutside: () => calls.push(`p${n}`),
            excludeRefs: [{ current: null }],
          }),
        { initialProps: { n: 1 } },
      );
      const before = add.mock.calls.length;
      const registered = getLayers()[0];
      rerender({ n: 2 });
      rerender({ n: 3 });
      expect(add.mock.calls.length).toBe(before);
      expect(getLayers()[0]).toBe(registered);
      keydown({ key: 'Escape' });
      expect(calls).toEqual(['e3', 'd3']);
      unmount();
      add.mockRestore();
    });

    it('attaches one shared set of capture listeners and removes them all when the stack empties', () => {
      const add = vi.spyOn(document, 'addEventListener');
      const remove = vi.spyOn(document, 'removeEventListener');
      const a = layer();
      const b = layer();
      const capture = (spy: typeof add) =>
        spy.mock.calls.filter((c) => c[2] === true).map((c) => c[0] as string);
      const added = capture(add);
      // Two layers, one listener set.
      expect([...added].sort()).toEqual(
        ['click', 'focusin', 'keydown', 'pointercancel', 'pointerdown', 'pointerup'].sort(),
      );
      b.unmount();
      expect(capture(remove)).toEqual([]);
      a.unmount();
      expect([...capture(remove)].sort()).toEqual([...added].sort());
      // Removed with the very same function references that were added.
      for (const [type, fn] of add.mock.calls.filter((c) => c[2] === true)) {
        expect(
          remove.mock.calls.some((c) => c[0] === type && c[1] === fn && c[2] === true),
        ).toBe(true);
      }
      add.mockRestore();
      remove.mockRestore();
    });

    it('nothing dismisses after unmount', () => {
      const a = layer();
      a.unmount();
      pointerdown(el('button'));
      keydown({ key: 'Escape' });
      expect(a.onDismiss).not.toHaveBeenCalled();
    });
  });
});
