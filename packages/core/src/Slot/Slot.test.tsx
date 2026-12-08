import { act, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import userEvent from '@testing-library/user-event';
import { Suspense, createRef, type ReactElement, type ReactNode, type Ref, type RefCallback } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { composeRefs } from './composeRefs';
import { mergeProps } from './mergeProps';
import { Slot, type SlotProps } from './Slot';

describe('Slot', () => {
  it('renders the child element itself, not a wrapper', () => {
    render(
      <Slot data-testid="slot">
        <a href="/x">link</a>
      </Slot>,
    );
    const el = screen.getByText('link');
    expect(el.tagName).toBe('A');
    expect(el).toHaveAttribute('href', '/x');
    expect(el).toHaveAttribute('data-testid', 'slot');
  });

  it('forwards the ref to the child DOM node', () => {
    const ref = createRef<HTMLAnchorElement>();
    render(
      <Slot ref={ref as never}>
        <a href="/x">link</a>
      </Slot>,
    );
    expect(ref.current?.tagName).toBe('A');
  });

  it('merges the child ref with the forwarded ref', () => {
    const outerRef = createRef<HTMLButtonElement>();
    const innerRef = createRef<HTMLButtonElement>();
    render(
      <Slot ref={outerRef as never}>
        <button ref={innerRef}>go</button>
      </Slot>,
    );
    expect(outerRef.current).toBe(innerRef.current);
    expect(outerRef.current?.tagName).toBe('BUTTON');
  });

  it('composes event handlers — child handler runs before Slot handler', async () => {
    const order: string[] = [];
    const user = userEvent.setup();
    render(
      <Slot onClick={() => order.push('slot')}>
        <button onClick={() => order.push('child')}>go</button>
      </Slot>,
    );
    await user.click(screen.getByText('go'));
    expect(order).toEqual(['child', 'slot']);
  });

  it('concatenates className', () => {
    render(
      <Slot className="from-slot">
        <button className="from-child">go</button>
      </Slot>,
    );
    expect(screen.getByText('go')).toHaveClass('from-slot', 'from-child');
  });

  it('lets the child value win for non-mergeable props', () => {
    render(
      <Slot data-state="closed">
        <button data-state="open">go</button>
      </Slot>,
    );
    expect(screen.getByText('go')).toHaveAttribute('data-state', 'open');
  });

  it('renders nothing and warns in dev when children is not a single valid element', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<Slot>{'not an element'}</Slot>);
    expect(container).toBeEmptyDOMElement();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

/**
 * What React's Flight client gives a client component for an element that a
 * Server Component streamed and that has not arrived yet (a client navigation):
 * a lazy node whose `_payload` is a thenable for the element.
 */
function streamed(): { node: ReactNode; arrive: (element: ReactElement) => Promise<void> } {
  let settle!: (element: ReactElement) => void;
  const payload = new Promise<ReactElement>((resolve) => {
    settle = resolve;
  });
  const node = { $$typeof: Symbol.for('react.lazy'), _payload: payload, _init: () => undefined };
  return {
    node: node as unknown as ReactNode,
    arrive: (element) =>
      act(async () => {
        settle(element);
        await payload;
      }),
  };
}

describe('Slot with a child that is still streaming in from a Server Component', () => {
  it('waits for the element, then merges its props and ref onto it (it does not render nothing)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<HTMLInputElement>();
    const { node, arrive } = streamed();
    await act(async () => {
      render(
        <Suspense fallback={<span>loading</span>}>
          <Slot ref={ref as never} data-testid="slot" id="merged">
            {node}
          </Slot>
        </Suspense>,
      );
    });
    expect(screen.getByText('loading')).toBeInTheDocument();
    await arrive(<input type="checkbox" aria-label="streamed" />);
    const input = await screen.findByLabelText('streamed');
    expect(input).toHaveAttribute('data-testid', 'slot');
    expect(input).toHaveAttribute('id', 'merged');
    expect(ref.current).toBe(input);
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('an element that already arrived renders at once, without suspending', () => {
    const payload = Object.assign(Promise.resolve(<a href="/x">link</a>), {
      status: 'fulfilled',
      value: <a href="/x">link</a>,
    });
    const node = { $$typeof: Symbol.for('react.lazy'), _payload: payload, _init: () => undefined };
    render(
      <Suspense fallback={<span>loading</span>}>
        <Slot data-testid="slot">{node as unknown as ReactNode}</Slot>
      </Suspense>,
    );
    expect(screen.queryByText('loading')).toBeNull();
    expect(screen.getByText('link')).toHaveAttribute('data-testid', 'slot');
  });

  it('an object that only looks lazy (no thenable payload) still renders nothing, without suspending', () => {
    const lookalike = { $$typeof: Symbol.for('react.lazy'), _payload: {}, _init: () => undefined };
    const { container } = render(<Slot>{lookalike as unknown as ReactNode}</Slot>);
    expect(container).toBeEmptyDOMElement();
  });
});

/**
 * Calls the forwardRef render function directly, outside any React render.
 * A hook-free Slot can be called this way; one that calls `useMergedRefs`
 * would throw "Invalid hook call". It also exposes the exact `ref` Slot hands
 * to `cloneElement`, which a DOM-level assertion cannot see.
 */
function renderSlot(props: SlotProps, ref: Ref<HTMLElement> | null): ReactElement<{ ref?: Ref<HTMLElement> }> {
  const render = (
    Slot as unknown as { render: (p: SlotProps, r: Ref<HTMLElement> | null) => ReactElement | null }
  ).render;
  return render(props, ref) as ReactElement<{ ref?: Ref<HTMLElement> }>;
}

describe('Slot ref handling (G1: hook-free, and no ref unless one exists)', () => {
  it('can be called as a plain function, outside a React render (it calls no hooks)', () => {
    expect(() => renderSlot({ children: <a href="/x">x</a> }, null)).not.toThrow();
  });

  it('attaches no ref when neither the forwarded ref nor the child ref is set', () => {
    // A non-null ref on a host element makes Next's Flight renderer throw
    // "Refs cannot be used in Server Components" when Slot renders there.
    expect(renderSlot({ children: <a href="/x">x</a> }, null).props.ref == null).toBe(true);
    expect(renderSlot({ children: <a href="/x">x</a> }, undefined as never).props.ref == null).toBe(true);
    expect(renderSlot({ children: <a href="/x" ref={null} /> }, null).props.ref == null).toBe(true);
  });

  it('passes a lone forwarded callback ref through by identity', () => {
    const forwarded: RefCallback<HTMLElement> = () => {};
    expect(renderSlot({ children: <a href="/x">x</a> }, forwarded).props.ref).toBe(forwarded);
  });

  it('passes a lone forwarded object ref through by identity', () => {
    const forwarded = createRef<HTMLElement>();
    expect(renderSlot({ children: <a href="/x">x</a> }, forwarded).props.ref).toBe(forwarded);
  });

  it('keeps a lone child ref, by identity', () => {
    const childRef: RefCallback<HTMLAnchorElement> = () => {};
    const el = renderSlot({ children: <a href="/x" ref={childRef} /> }, null);
    expect(el.props.ref).toBe(childRef);
  });

  it('composes the forwarded and child refs into one function that sets both', () => {
    const forwarded = createRef<HTMLElement>();
    const childRef = vi.fn();
    const el = renderSlot({ children: <a href="/x" ref={childRef} /> }, forwarded);
    expect(typeof el.props.ref).toBe('function');
    const node = document.createElement('a');
    (el.props.ref as RefCallback<HTMLElement>)(node);
    expect(forwarded.current).toBe(node);
    expect(childRef).toHaveBeenCalledWith(node);
  });

  it('composed refs honour cleanup functions returned by a callback ref (React 19)', () => {
    const cleanup = vi.fn();
    const forwarded = createRef<HTMLElement>();
    const childRef: RefCallback<HTMLAnchorElement> = () => cleanup;
    const el = renderSlot({ children: <a href="/x" ref={childRef} /> }, forwarded);
    const node = document.createElement('a');
    const detach = (el.props.ref as RefCallback<HTMLElement>)(node);
    expect(typeof detach).toBe('function');
    expect(forwarded.current).toBe(node);
    (detach as () => void)();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(forwarded.current).toBeNull();
  });

  // Probed against the old Slot (a hook after the early return) on React 19.2:
  // going between one hook and none neither throws nor logs, in or out of
  // StrictMode, so this behavioural flip cannot tell the old Slot from the new
  // one. It stays as a regression pin for the user-visible behaviour; hook-
  // freeness itself is pinned by 'can be called as a plain function, outside a
  // React render (it calls no hooks)' and by the source pin below.
  it('a child that alternates between an element and a non-element re-renders without throwing', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<HTMLElement>();
    const { rerender, container } = render(
      <Slot ref={ref}>
        <a href="/x">first</a>
      </Slot>,
    );
    expect(container.querySelector('a')).not.toBeNull();
    // element -> non-element. `null`, not text: a text child would consume warnOnce's one-shot
    // 'Slot:invalid-child' key and make the dev-warning test above order-dependent under --sequence.shuffle.
    expect(() => rerender(<Slot ref={ref}>{null}</Slot>)).not.toThrow();
    expect(container).toBeEmptyDOMElement();
    // non-element -> element.
    expect(() =>
      rerender(
        <Slot ref={ref}>
          <a href="/y">second</a>
        </Slot>,
      ),
    ).not.toThrow();
    expect(ref.current?.getAttribute('href')).toBe('/y');
    warnSpy.mockRestore();
  });

  it('Slot.tsx and composeRefs.ts contain no hook call (source pin, comments stripped)', () => {
    for (const file of ['Slot.tsx', 'composeRefs.ts']) {
      const source = readFileSync(join(__dirname, file), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '');
      expect(source, file + ' must stay hook-free').not.toMatch(/\buse[A-Z]\w*\s*\(/);
      expect(source, file + ' must not import a hook module').not.toMatch(/useMergedRefs/);
    }
  });

  it('a lone forwarded callback ref keeps its identity across re-renders (called once, not null-then-node each commit)', () => {
    const calls: Array<HTMLElement | null> = [];
    const forwarded: RefCallback<HTMLElement> = (node) => {
      calls.push(node);
    };
    const tree = (label: string) => (
      <Slot ref={forwarded}>
        <a href="/x">{label}</a>
      </Slot>
    );
    const { rerender } = render(tree('a'));
    rerender(tree('b'));
    rerender(tree('c'));
    expect(calls).toHaveLength(1);
    expect(calls[0]?.tagName).toBe('A');
  });

  it('both refs set: each is attached on mount and cleared on unmount', () => {
    const forwarded = createRef<HTMLElement>();
    const childRef = createRef<HTMLAnchorElement>();
    const { unmount } = render(
      <Slot ref={forwarded}>
        <a href="/x" ref={childRef}>
          x
        </a>
      </Slot>,
    );
    expect(forwarded.current).not.toBeNull();
    expect(childRef.current).toBe(forwarded.current);
    unmount();
    expect(forwarded.current).toBeNull();
    expect(childRef.current).toBeNull();
  });
});

describe('composeRefs', () => {
  it('ignores undefined and null members', () => {
    const composed = composeRefs<HTMLElement>(undefined, null);
    expect(() => composed(document.createElement('div'))).not.toThrow();
  });

  it('with no cleanup returned, returns nothing and forwards null to every member on detach', () => {
    const a = createRef<HTMLElement>();
    const b = vi.fn();
    const composed = composeRefs<HTMLElement>(a, b);
    const node = document.createElement('div');
    expect(composed(node)).toBeUndefined();
    expect(a.current).toBe(node);
    composed(null);
    expect(a.current).toBeNull();
    expect(b).toHaveBeenLastCalledWith(null);
  });

  it('with a cleanup returned by one member, runs it on detach and resets the others', () => {
    const a = createRef<HTMLElement>();
    const noCleanup = vi.fn();
    const cleanup = vi.fn();
    const withCleanup: RefCallback<HTMLElement> = () => cleanup;
    const composed = composeRefs<HTMLElement>(a, noCleanup, withCleanup);
    const node = document.createElement('div');
    const detach = composed(node) as () => void;
    detach();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(a.current).toBeNull();
    expect(noCleanup).toHaveBeenLastCalledWith(null);
  });
});

describe('mergeProps', () => {
  describe('pure function', () => {
    it('skips a child key whose value is undefined, keeping the Slot value', () => {
      expect(mergeProps({ id: 'slot', title: 'a' }, { id: undefined, title: undefined })).toEqual({
        id: 'slot',
        title: 'a',
      });
    });

    it('skips a child key whose value is null, keeping the Slot value', () => {
      expect(mergeProps({ id: 'slot' }, { id: null })).toEqual({ id: 'slot' });
    });

    it('does not add a key the Slot lacks when the child sets it undefined or null', () => {
      const merged = mergeProps({}, { id: undefined, title: null });
      expect('id' in merged).toBe(false);
      expect('title' in merged).toBe(false);
    });

    it('lets defined falsy child values win', () => {
      expect(
        mergeProps(
          { 'data-x': 'a', 'aria-hidden': 'true', tabIndex: -1, title: 'slot' },
          { 'data-x': false, 'aria-hidden': false, tabIndex: 0, title: '' },
        ),
      ).toEqual({ 'data-x': false, 'aria-hidden': false, tabIndex: 0, title: '' });
    });

    it('composes handlers with the child first and keeps the Slot handler for an unset child handler', () => {
      const order: string[] = [];
      const merged = mergeProps(
        { onClick: () => order.push('slot'), onFocus: () => order.push('slot-focus') },
        { onClick: () => order.push('child'), onFocus: undefined },
      );
      (merged.onClick as () => void)();
      (merged.onFocus as () => void)();
      expect(order).toEqual(['child', 'slot', 'slot-focus']);
    });

    it('concatenates className as Slot then child, and keeps Slot className for an unset child', () => {
      expect(mergeProps({ className: 'a' }, { className: 'b' }).className).toBe('a b');
      expect(mergeProps({ className: 'a' }, { className: undefined }).className).toBe('a');
      expect(mergeProps({ className: 'a' }, { className: null }).className).toBe('a');
    });

    it('shallow-merges style with the child winning per key, and keeps Slot style for an unset child', () => {
      expect(mergeProps({ style: { color: 'red', top: 1 } }, { style: { color: 'blue' } }).style).toEqual({
        color: 'blue',
        top: 1,
      });
      expect(mergeProps({ style: { color: 'red' } }, { style: undefined }).style).toEqual({ color: 'red' });
    });
  });

  describe('through Slot', () => {
    it.each([
      ['undefined', undefined],
      ['null', null],
    ])(
      'a child prop set to %s keeps the Slot value for className, style, data-*, aria-*, id, onClick',
      async (_name, unset) => {
        const spy = vi.fn();
        const user = userEvent.setup();
        const props = {
          className: unset,
          style: unset,
          'data-probe': unset,
          'aria-label': unset,
          id: unset,
          onClick: unset,
        } as Record<string, unknown>;
        render(
          <Slot
            className="from-slot"
            style={{ color: 'red' }}
            data-probe="1"
            aria-label="slot label"
            id="slot-id"
            onClick={spy}
          >
            <button {...props}>go</button>
          </Slot>,
        );
        const el = screen.getByText('go');
        expect(el).toHaveClass('from-slot');
        expect(el.style.color).toBe('red');
        expect(el).toHaveAttribute('data-probe', '1');
        expect(el).toHaveAttribute('aria-label', 'slot label');
        expect(el).toHaveAttribute('id', 'slot-id');
        await user.click(el);
        expect(spy).toHaveBeenCalledTimes(1);
      },
    );

    it('a child ref of undefined still forwards the Slot ref', () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <Slot ref={ref as never}>
          <button ref={undefined}>go</button>
        </Slot>,
      );
      expect(ref.current).toBe(screen.getByText('go'));
    });

    it('lets falsy but defined child values win over the Slot value', () => {
      render(
        <Slot data-x="a" aria-hidden="true" tabIndex={-1} title="slot title">
          <button data-x={false as unknown as string} aria-hidden={false} tabIndex={0} title="">
            go
          </button>
        </Slot>,
      );
      const el = screen.getByText('go');
      expect(el).toHaveAttribute('aria-hidden', 'false');
      expect(el).toHaveAttribute('tabindex', '0');
      expect(el).toHaveAttribute('title', '');
      expect(el).toHaveAttribute('data-x', 'false');
    });

    it('lets a defined child value win unchanged', () => {
      render(
        <Slot id="slot-id" aria-label="slot">
          <button id="child-id" aria-label="child">
            go
          </button>
        </Slot>,
      );
      const el = screen.getByText('go');
      expect(el).toHaveAttribute('id', 'child-id');
      expect(el).toHaveAttribute('aria-label', 'child');
    });

    it('runs the child handler before the Slot handler, and keeps the Slot handler for a child handler of undefined', async () => {
      const order: string[] = [];
      const user = userEvent.setup();
      const { rerender } = render(
        <Slot onClick={() => order.push('slot')}>
          <button onClick={() => order.push('child')}>go</button>
        </Slot>,
      );
      await user.click(screen.getByText('go'));
      expect(order).toEqual(['child', 'slot']);

      order.length = 0;
      rerender(
        <Slot onClick={() => order.push('slot')}>
          <button onClick={undefined}>go</button>
        </Slot>,
      );
      await user.click(screen.getByText('go'));
      expect(order).toEqual(['slot']);
    });

    it('concatenates className as Slot then child', () => {
      render(
        <Slot className="from-slot">
          <button className="from-child">go</button>
        </Slot>,
      );
      expect(screen.getByText('go').className).toBe('from-slot from-child');
    });

    it('shallow-merges style with the child winning per key', () => {
      render(
        <Slot style={{ color: 'red', top: '1px' }}>
          <button style={{ color: 'blue' }}>go</button>
        </Slot>,
      );
      const el = screen.getByText('go');
      expect(el.style.color).toBe('blue');
      expect(el.style.top).toBe('1px');
    });

    it('leaves a key absent when the Slot lacks it and the child sets it undefined', () => {
      render(
        <Slot>
          <button title={undefined} data-gone={undefined}>
            go
          </button>
        </Slot>,
      );
      const el = screen.getByText('go');
      expect(el).not.toHaveAttribute('title');
      expect(el).not.toHaveAttribute('data-gone');
    });

    it('keeps every layer when Slots are nested and the inner child sets keys undefined', async () => {
      const spy = vi.fn();
      const user = userEvent.setup();
      render(
        <Slot className="outer" data-outer="1" onClick={spy}>
          <Slot className="inner" data-inner="1">
            <button className={undefined} data-outer={undefined} data-inner={undefined}>
              go
            </button>
          </Slot>
        </Slot>,
      );
      const el = screen.getByText('go');
      expect(el).toHaveClass('outer', 'inner');
      expect(el).toHaveAttribute('data-outer', '1');
      expect(el).toHaveAttribute('data-inner', '1');
      await user.click(el);
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});
