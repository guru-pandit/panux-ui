import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Kbd } from './Kbd';
import { kbdRecipe } from './Kbd.css';
import * as barrel from '../index';

describe('Kbd structure', () => {
  it('renders a kbd element with the recipe class and its children', () => {
    render(<Kbd>Ctrl</Kbd>);
    const el = screen.getByText('Ctrl');
    expect(el.tagName).toBe('KBD');
    expect(el).toHaveClass(kbdRecipe());
  });

  it('forwards the ref to the kbd element', () => {
    const ref = createRef<HTMLElement>();
    render(<Kbd ref={ref}>Esc</Kbd>);
    expect(ref.current).toBe(screen.getByText('Esc'));
  });

  it('spreads DOM props (id, lang, data and aria attributes, handlers)', () => {
    render(
      <Kbd id="k" lang="de" data-testid="t" aria-describedby="d" title="key">
        Strg
      </Kbd>,
    );
    const el = screen.getByTestId('t');
    expect(el).toHaveAttribute('id', 'k');
    expect(el).toHaveAttribute('lang', 'de');
    expect(el).toHaveAttribute('aria-describedby', 'd');
    expect(el).toHaveAttribute('title', 'key');
  });

  it('merges a consumer className after the recipe class', () => {
    render(<Kbd className="mine">A</Kbd>);
    const el = screen.getByText('A');
    expect(el).toHaveClass('mine');
    expect(el).toHaveClass(kbdRecipe());
  });

  it('emits no data attribute of its own', () => {
    render(<Kbd label="Command">K</Kbd>);
    const el = screen.getByText('K').closest('kbd')!;
    expect(el.getAttributeNames().filter((name) => name.startsWith('data-'))).toEqual([]);
  });

  it('is exported from the barrel', () => {
    expect(barrel.Kbd).toBe(Kbd);
  });
});

describe('Kbd axes', () => {
  it.each(['raised', 'outline', 'subtle'] as const)(
    'variant="%s" adds its recipe class',
    (variant) => {
      render(<Kbd variant={variant}>V</Kbd>);
      expect(screen.getByText('V')).toHaveClass(kbdRecipe({ variant }));
      expect(screen.getByText('V')).toHaveClass(kbdRecipe.classNames.variants.variant[variant]);
    },
  );

  it.each(['sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    render(<Kbd size={size}>S</Kbd>);
    expect(screen.getByText('S')).toHaveClass(kbdRecipe.classNames.variants.size[size]);
  });

  it('with no props the class equals the recipe default call (defaults live in the recipe)', () => {
    render(<Kbd>D</Kbd>);
    expect(screen.getByText('D').className).toBe(kbdRecipe());
  });
});

describe('Kbd label', () => {
  it('hides the symbol from assistive technology and adds visually hidden text', () => {
    render(<Kbd label="Command">⌘</Kbd>);
    const symbol = screen.getByText('⌘');
    expect(symbol).toHaveAttribute('aria-hidden', 'true');
    const hidden = screen.getByText('Command');
    expect(hidden).not.toHaveAttribute('aria-hidden');
    expect(hidden).toHaveStyle({ position: 'absolute' });
    expect(symbol.nextElementSibling).toBe(hidden);
  });

  it('never sets aria-label', () => {
    const { container } = render(<Kbd label="Option">⌥</Kbd>);
    expect(container.querySelector('[aria-label]')).toBeNull();
  });

  it('the accessible text is exactly the label (aria-hidden content is not read)', () => {
    render(<Kbd label="Shift">⇧</Kbd>);
    const kbd = screen.getByText('Shift').closest('kbd')!;
    const readable = Array.from(kbd.childNodes)
      .filter((node) => !(node instanceof Element && node.getAttribute('aria-hidden') === 'true'))
      .map((node) => node.textContent)
      .join('');
    expect(readable).toBe('Shift');
  });

  it('without a label the children render as-is, with no wrapper', () => {
    const { container } = render(<Kbd>Ctrl</Kbd>);
    expect(container.querySelector('[aria-hidden]')).toBeNull();
    expect(container.firstElementChild!.innerHTML).toBe('Ctrl');
  });

  it('an empty label renders the children as-is', () => {
    const { container } = render(<Kbd label="">⌫</Kbd>);
    expect(container.querySelector('[aria-hidden]')).toBeNull();
  });
});

describe('Kbd asChild', () => {
  it('renders onto the child, with the recipe class, ref and props', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Kbd asChild ref={ref} className="mine" data-testid="t">
        <span className="child">Tab</span>
      </Kbd>,
    );
    const el = screen.getByTestId('t');
    expect(el.tagName).toBe('SPAN');
    expect(el).toHaveClass('child', 'mine', kbdRecipe());
    expect(ref.current).toBe(el);
    expect(document.querySelector('kbd')).toBeNull();
  });

  it('wraps the child own children when a label is given', () => {
    render(
      <Kbd asChild label="Enter" data-testid="t">
        <kbd id="own">↵</kbd>
      </Kbd>,
    );
    const el = screen.getByTestId('t');
    expect(el).toHaveAttribute('id', 'own');
    expect(screen.getByText('↵')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Enter').parentElement).toBe(el);
    expect(el.querySelector('[aria-label]')).toBeNull();
  });

  it('passes a non-element child through unchanged when a label is given', () => {
    render(
      <Kbd asChild label="x">
        {null}
      </Kbd>,
    );
    expect(screen.queryByText('x')).toBeNull();
  });
});
