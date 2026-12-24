import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import * as barrel from '../index';
import { Skeleton } from './Skeleton';
import { SKELETON_DEFAULTS, skeletonRecipe } from './Skeleton.css';

const rootOf = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('Skeleton structure', () => {
  it('renders one span with the recipe class', () => {
    const { container } = render(<Skeleton />);
    const el = rootOf(container);
    expect(container.children).toHaveLength(1);
    expect(el.tagName).toBe('SPAN');
    expect(el).toHaveClass(skeletonRecipe());
  });

  it('forwards the ref to the span', () => {
    const ref = createRef<HTMLSpanElement>();
    const { container } = render(<Skeleton ref={ref} />);
    expect(ref.current).toBe(rootOf(container));
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
  });

  it('spreads DOM props and merges className after the recipe class', () => {
    const onClick = vi.fn();
    const { container } = render(
      <Skeleton id="s" data-testid="t" className="mine" title="Loading" onClick={onClick} />,
    );
    const el = rootOf(container);
    expect(el).toHaveAttribute('id', 's');
    expect(el).toHaveAttribute('data-testid', 't');
    expect(el).toHaveAttribute('title', 'Loading');
    expect(el).toHaveClass('mine');
    expect(el).toHaveClass(skeletonRecipe());
    el.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is exported from the barrel', () => {
    expect(barrel.Skeleton).toBe(Skeleton);
  });

  it('carries no data-state, no inline style and no aria-busy', () => {
    const { container } = render(<Skeleton />);
    const el = rootOf(container);
    expect(el).not.toHaveAttribute('data-state');
    expect(el).not.toHaveAttribute('style');
    expect(el).not.toHaveAttribute('aria-busy');
  });
});

describe('Skeleton loading', () => {
  it('loads by default: aria-hidden, inert and data-loading', () => {
    const { container } = render(<Skeleton />);
    const el = rootOf(container);
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el).toHaveAttribute('inert');
    expect(el).toHaveAttribute('data-loading');
  });

  it('keeps the children in the DOM while loading', () => {
    const { container } = render(
      <Skeleton>
        <button type="button">Save</button>
        Text
      </Skeleton>,
    );
    const el = rootOf(container);
    expect(el.querySelector('button')).not.toBeNull();
    expect(el).toHaveTextContent('Text');
  });

  it('loading={false} keeps the same element with no aria-hidden, inert or data-loading', () => {
    const ref = createRef<HTMLSpanElement>();
    const { container, rerender } = render(
      <Skeleton ref={ref} id="k">
        Hello
      </Skeleton>,
    );
    const el = rootOf(container);
    rerender(
      <Skeleton ref={ref} id="k" loading={false}>
        Hello
      </Skeleton>,
    );
    expect(rootOf(container)).toBe(el);
    expect(ref.current).toBe(el);
    expect(el).toHaveAttribute('id', 'k');
    expect(el).not.toHaveAttribute('aria-hidden');
    expect(el).not.toHaveAttribute('inert');
    expect(el).not.toHaveAttribute('data-loading');
    expect(el).toHaveClass(skeletonRecipe());
  });

  it('never emits a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <>
        <Skeleton />
        <Skeleton loading={false} />
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});

describe('Skeleton variant and radius', () => {
  it('defaults come from the recipe, not from a prop default', () => {
    expect(SKELETON_DEFAULTS).toEqual({ variant: 'rect', radius: 'md' });
    const { container } = render(<Skeleton />);
    expect(rootOf(container)).toHaveClass(skeletonRecipe({ variant: 'rect', radius: 'md' }));
  });

  it.each(['text', 'rect', 'circle'] as const)('variant="%s" gets its recipe class', (variant) => {
    const { container } = render(<Skeleton variant={variant} radius="md" />);
    expect(rootOf(container)).toHaveClass(skeletonRecipe({ variant, radius: variant === 'circle' ? 'full' : 'md' }));
  });

  it.each(['none', 'sm', 'md', 'lg', 'full'] as const)('radius="%s" gets its recipe class', (radius) => {
    const { container } = render(<Skeleton radius={radius} />);
    expect(rootOf(container)).toHaveClass(skeletonRecipe({ radius }));
  });

  it('the circle variant always uses the full radius, whatever radius is passed', () => {
    const { container } = render(<Skeleton variant="circle" radius="none" />);
    const el = rootOf(container);
    expect(el).toHaveClass(skeletonRecipe({ variant: 'circle', radius: 'full' }));
    expect(el).not.toHaveClass(skeletonRecipe({ variant: 'circle', radius: 'none' }));
  });
});

describe('Skeleton asChild', () => {
  it('merges the recipe class, attributes, ref and DOM props onto the single child', () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      <Skeleton asChild id="x" ref={ref}>
        <i className="child" />
      </Skeleton>,
    );
    const el = rootOf(container);
    expect(container.children).toHaveLength(1);
    expect(el.tagName).toBe('I');
    expect(ref.current).toBe(el);
    expect(el).toHaveClass('child');
    expect(el).toHaveClass(skeletonRecipe());
    expect(el).toHaveAttribute('id', 'x');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el).toHaveAttribute('inert');
    expect(el).toHaveAttribute('data-loading');
  });

  it('with loading={false} the child has no aria-hidden, inert or data-loading, yet keeps ref and props', () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      <Skeleton asChild loading={false} id="y" ref={ref}>
        <p>Real content</p>
      </Skeleton>,
    );
    const el = rootOf(container);
    expect(ref.current).toBe(el);
    expect(el).toHaveAttribute('id', 'y');
    expect(el).not.toHaveAttribute('aria-hidden');
    expect(el).not.toHaveAttribute('inert');
    expect(el).not.toHaveAttribute('data-loading');
  });

  it('with loading={false} the child gets no recipe class at all (it renders plainly), only its own and the passed className', () => {
    const { container } = render(
      <Skeleton asChild loading={false} className="mine">
        <p className="child">Real content</p>
      </Skeleton>,
    );
    const el = rootOf(container);
    expect(el.className.split(' ').sort()).toEqual(['child', 'mine']);
    expect(el).not.toHaveClass(skeletonRecipe());
  });

  it('asChild is not forwarded to the DOM', () => {
    const { container } = render(
      <Skeleton asChild>
        <b />
      </Skeleton>,
    );
    expect(rootOf(container)).not.toHaveAttribute('aschild');
  });
});

describe('Skeleton bare text children', () => {
  it('keeps a bare text node unwrapped (the `> *` rule cannot reach it, the transparent colour on the box hides it)', () => {
    const { container } = render(<Skeleton>Bare</Skeleton>);
    const el = rootOf(container);
    expect(el.childNodes).toHaveLength(1);
    expect(el.firstChild?.nodeType).toBe(Node.TEXT_NODE);
    expect(el.children).toHaveLength(0);
  });

  it('an element-wrapped child is matched by the `> *` rule shape', () => {
    const { container } = render(
      <Skeleton>
        <span>Wrapped</span>
      </Skeleton>,
    );
    expect(rootOf(container).matches('[data-loading]')).toBe(true);
    expect(rootOf(container).querySelectorAll(':scope > *')).toHaveLength(1);
  });
});
