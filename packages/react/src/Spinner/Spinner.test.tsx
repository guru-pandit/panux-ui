import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import * as barrel from '../index';
import { Spinner } from './Spinner';
import { SPINNER_DEFAULTS, spinnerRecipe } from './Spinner.css';

const spinnerOf = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('Spinner structure', () => {
  it('renders one span with the recipe class and no children', () => {
    const { container } = render(<Spinner />);
    const el = spinnerOf(container);
    expect(container.children).toHaveLength(1);
    expect(el.tagName).toBe('SPAN');
    expect(el).toHaveClass(spinnerRecipe());
    expect(el.childNodes).toHaveLength(0);
  });

  it('forwards the ref to the span', () => {
    const ref = createRef<HTMLSpanElement>();
    const { container } = render(<Spinner ref={ref} />);
    expect(ref.current).toBe(spinnerOf(container));
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
  });

  it('spreads DOM props and merges className after the recipe class', () => {
    const onClick = vi.fn();
    const { container } = render(
      <Spinner id="s" data-testid="t" className="mine" title="Loading" onClick={onClick} />,
    );
    const el = spinnerOf(container);
    expect(el).toHaveAttribute('id', 's');
    expect(el).toHaveAttribute('data-testid', 't');
    expect(el).toHaveAttribute('title', 'Loading');
    expect(el).toHaveClass('mine');
    expect(el).toHaveClass(spinnerRecipe());
    el.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is exported from the barrel', () => {
    expect(barrel.Spinner).toBe(Spinner);
  });

  it('carries no data-state and no inline style', () => {
    const { container } = render(<Spinner size="lg" label="Loading" />);
    const el = spinnerOf(container);
    expect(el).not.toHaveAttribute('data-state');
    expect(el).not.toHaveAttribute('style');
  });
});

describe('Spinner size', () => {
  it('defaults to inherit from the recipe, not from a prop default', () => {
    expect(SPINNER_DEFAULTS).toEqual({ size: 'inherit' });
    const { container } = render(<Spinner />);
    expect(spinnerOf(container)).toHaveClass(spinnerRecipe({ size: 'inherit' }));
  });

  it.each(['inherit', 'sm', 'md', 'lg'] as const)('size="%s" gets its recipe class', (size) => {
    const { container } = render(<Spinner size={size} />);
    expect(spinnerOf(container)).toHaveClass(spinnerRecipe({ size }));
  });

  it('the four sizes produce four different class lists', () => {
    const lists = (['inherit', 'sm', 'md', 'lg'] as const).map((size) => spinnerRecipe({ size }));
    expect(new Set(lists).size).toBe(4);
  });
});

describe('Spinner accessibility', () => {
  it('is decorative without a label: aria-hidden, no role, no name', () => {
    const { container } = render(<Spinner />);
    const el = spinnerOf(container);
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el).not.toHaveAttribute('role');
    expect(el).not.toHaveAttribute('aria-label');
  });

  it('a non-empty label gives role=progressbar and aria-label, with no value attributes and not hidden', () => {
    const { container } = render(<Spinner label="Loading results" />);
    const el = spinnerOf(container);
    expect(el).toHaveAttribute('role', 'progressbar');
    expect(el).toHaveAttribute('aria-label', 'Loading results');
    expect(el).not.toHaveAttribute('aria-hidden');
    for (const name of ['aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext']) {
      expect(el).not.toHaveAttribute(name);
    }
  });

  it.each(['', '   '])('an empty or whitespace-only label (%j) is decorative', (label) => {
    const { container } = render(<Spinner label={label} />);
    const el = spinnerOf(container);
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el).not.toHaveAttribute('role');
    expect(el).not.toHaveAttribute('aria-label');
  });

  it('never uses role=status, with or without a label, and emits no warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(
      <>
        <Spinner />
        <Spinner label="Busy" />
        <Spinner label="" />
        <Spinner label="  " />
      </>,
    );
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});

describe('Spinner asChild', () => {
  it('merges the recipe class, aria and DOM props onto the single child element', () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      <Spinner asChild label="Loading" size="md" id="x" ref={ref}>
        <i className="child" />
      </Spinner>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(container.children).toHaveLength(1);
    expect(el.tagName).toBe('I');
    expect(ref.current).toBe(el);
    expect(el).toHaveClass('child');
    expect(el).toHaveClass(spinnerRecipe({ size: 'md' }));
    expect(el).toHaveAttribute('role', 'progressbar');
    expect(el).toHaveAttribute('aria-label', 'Loading');
    expect(el).toHaveAttribute('id', 'x');
  });

  it('a decorative asChild spinner is aria-hidden on the child', () => {
    const { container } = render(
      <Spinner asChild>
        <b />
      </Spinner>,
    );
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('asChild is not forwarded to the DOM', () => {
    const { container } = render(
      <Spinner asChild>
        <b />
      </Spinner>,
    );
    expect(container.firstElementChild).not.toHaveAttribute('aschild');
  });
});
