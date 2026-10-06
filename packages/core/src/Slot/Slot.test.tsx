import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { mergeProps } from './mergeProps';
import { Slot } from './Slot';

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
