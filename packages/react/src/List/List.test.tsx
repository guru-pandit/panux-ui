import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { List, ListIndicator, ListItem, ListRoot } from './List';
import { listIndicatorRecipe, listItemRecipe, listRootRecipe } from './List.css';
import * as barrel from '../index';

describe('List structure', () => {
  it('Root renders a ul with the recipe class and Item renders a li', () => {
    render(
      <List.Root data-testid="root">
        <List.Item>One</List.Item>
      </List.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('UL');
    expect(root).toHaveClass(listRootRecipe());
    expect(screen.getByText('One').tagName).toBe('LI');
    expect(screen.getByText('One')).toHaveClass(listItemRecipe());
    expect(screen.getByRole('list')).toBe(root);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('ordered renders an ol', () => {
    render(
      <List.Root ordered data-testid="root">
        <List.Item>One</List.Item>
      </List.Root>,
    );
    expect(screen.getByTestId('root').tagName).toBe('OL');
    expect(screen.getByTestId('root')).toHaveClass(listRootRecipe({ ordered: true }));
  });

  it('start and reversed pass through to the ol and are not written to a ul', () => {
    const { rerender } = render(
      <List.Root ordered start={3} reversed data-testid="root">
        <List.Item>One</List.Item>
      </List.Root>,
    );
    expect(screen.getByTestId('root')).toHaveAttribute('start', '3');
    expect(screen.getByTestId('root')).toHaveAttribute('reversed');
    rerender(
      <List.Root start={3} reversed data-testid="root">
        <List.Item>One</List.Item>
      </List.Root>,
    );
    expect(screen.getByTestId('root')).not.toHaveAttribute('start');
    expect(screen.getByTestId('root')).not.toHaveAttribute('reversed');
  });

  it('role="list" only when marker is none, and an explicit role wins', () => {
    const { rerender } = render(<List.Root data-testid="root" />);
    expect(screen.getByTestId('root')).not.toHaveAttribute('role');
    rerender(<List.Root data-testid="root" marker="default" />);
    expect(screen.getByTestId('root')).not.toHaveAttribute('role');
    rerender(<List.Root data-testid="root" marker="none" />);
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'list');
    rerender(<List.Root data-testid="root" marker="none" role="menu" />);
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'menu');
  });

  it('Indicator renders a span that is aria-hidden by default and overridable', () => {
    render(
      <List.Item>
        <List.Indicator data-testid="a">x</List.Indicator>
        <List.Indicator data-testid="b" aria-hidden={false} aria-label="done">
          y
        </List.Indicator>
      </List.Item>,
    );
    expect(screen.getByTestId('a').tagName).toBe('SPAN');
    expect(screen.getByTestId('a')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('a')).toHaveClass(listIndicatorRecipe());
    expect(screen.getByTestId('b')).toHaveAttribute('aria-hidden', 'false');
  });

  it('emits no data attribute of its own on any part', () => {
    render(
      <List.Root data-testid="root">
        <List.Item data-testid="item">
          <List.Indicator data-testid="ind" />
        </List.Item>
      </List.Root>,
    );
    for (const id of ['root', 'item', 'ind']) {
      const names = screen.getByTestId(id).getAttributeNames();
      expect(names.filter((n) => n.startsWith('data-') && n !== 'data-testid')).toEqual([]);
    }
  });

  it('is exported from the barrel, with the namespace and the named parts', () => {
    expect(barrel.List).toBe(List);
    expect(barrel.ListRoot).toBe(ListRoot);
    expect(barrel.ListItem).toBe(ListItem);
    expect(barrel.ListIndicator).toBe(ListIndicator);
    expect(List.Root).toBe(ListRoot);
    expect(List.Item).toBe(ListItem);
    expect(List.Indicator).toBe(ListIndicator);
  });
});

describe('List refs, DOM props and className on every part', () => {
  it('forwards refs to the three elements', () => {
    const root = createRef<HTMLElement>();
    const item = createRef<HTMLLIElement>();
    const ind = createRef<HTMLSpanElement>();
    render(
      <List.Root ref={root}>
        <List.Item ref={item}>
          <List.Indicator ref={ind} />
        </List.Item>
      </List.Root>,
    );
    expect(root.current?.tagName).toBe('UL');
    expect(item.current?.tagName).toBe('LI');
    expect(ind.current?.tagName).toBe('SPAN');
  });

  it('spreads DOM props and merges className after the recipe class on every part', () => {
    render(
      <List.Root id="r" lang="de" aria-label="things" className="mine-r" data-testid="r">
        <List.Item id="i" title="item" className="mine-i" data-testid="i">
          <List.Indicator id="n" className="mine-n" data-testid="n" />
        </List.Item>
      </List.Root>,
    );
    expect(screen.getByTestId('r')).toHaveAttribute('id', 'r');
    expect(screen.getByTestId('r')).toHaveAttribute('lang', 'de');
    expect(screen.getByTestId('r')).toHaveAttribute('aria-label', 'things');
    expect(screen.getByTestId('r')).toHaveClass('mine-r', listRootRecipe());
    expect(screen.getByTestId('i')).toHaveAttribute('title', 'item');
    expect(screen.getByTestId('i')).toHaveClass('mine-i', listItemRecipe());
    expect(screen.getByTestId('n')).toHaveAttribute('id', 'n');
    expect(screen.getByTestId('n')).toHaveClass('mine-n', listIndicatorRecipe());
  });
});

describe('List axes', () => {
  it.each(['plain', 'divided'] as const)('variant="%s" adds its recipe class', (variant) => {
    render(<List.Root variant={variant} data-testid="r" />);
    expect(screen.getByTestId('r')).toHaveClass(
      listRootRecipe.classNames.variants.variant[variant],
    );
  });

  it.each(['sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    render(<List.Root size={size} data-testid="r" />);
    expect(screen.getByTestId('r')).toHaveClass(listRootRecipe.classNames.variants.size[size]);
  });

  it.each(['default', 'none'] as const)('marker="%s" adds its recipe class', (marker) => {
    render(<List.Root marker={marker} data-testid="r" />);
    expect(screen.getByTestId('r')).toHaveClass(listRootRecipe.classNames.variants.marker[marker]);
  });

  it('with no props the class equals the recipe default call (defaults live in the recipe)', () => {
    render(<List.Root data-testid="r" />);
    expect(screen.getByTestId('r').className).toBe(listRootRecipe());
  });
});

describe('List asChild', () => {
  it('Root renders onto the child, with the recipe class, ref and props', () => {
    const ref = createRef<HTMLElement>();
    render(
      <List.Root asChild ref={ref} className="mine" data-testid="t" marker="none">
        <div className="child" />
      </List.Root>,
    );
    const el = screen.getByTestId('t');
    expect(el.tagName).toBe('DIV');
    expect(el).toHaveClass('child', 'mine', listRootRecipe({ marker: 'none' }));
    expect(el).toHaveAttribute('role', 'list');
    expect(ref.current).toBe(el);
    expect(document.querySelector('ul, ol')).toBeNull();
  });

  it('Item renders onto the child', () => {
    const ref = createRef<HTMLLIElement>();
    render(
      <List.Item asChild ref={ref} className="mine" data-testid="t">
        <div className="child" />
      </List.Item>,
    );
    const el = screen.getByTestId('t');
    expect(el.tagName).toBe('DIV');
    expect(el).toHaveClass('child', 'mine', listItemRecipe());
    expect(ref.current).toBe(el);
  });

  it('Indicator renders onto the child and stays aria-hidden', () => {
    const ref = createRef<HTMLSpanElement>();
    render(
      <List.Indicator asChild ref={ref} className="mine" data-testid="t">
        <b className="child">v</b>
      </List.Indicator>,
    );
    const el = screen.getByTestId('t');
    expect(el.tagName).toBe('B');
    expect(el).toHaveClass('child', 'mine', listIndicatorRecipe());
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(ref.current).toBe(el);
  });
});

describe('List misuse and nesting', () => {
  it('Item and Indicator outside a Root still render with the recipe class', () => {
    render(
      <>
        <List.Item data-testid="i">x</List.Item>
        <List.Indicator data-testid="n">y</List.Indicator>
      </>,
    );
    expect(screen.getByTestId('i')).toHaveClass(listItemRecipe());
    expect(screen.getByTestId('n')).toHaveClass(listIndicatorRecipe());
  });

  it('nested lists render nested ul and ol elements', () => {
    render(
      <List.Root data-testid="outer">
        <List.Item>
          Parent
          <List.Root ordered data-testid="inner">
            <List.Item>Child</List.Item>
          </List.Root>
        </List.Item>
      </List.Root>,
    );
    expect(screen.getByTestId('inner').tagName).toBe('OL');
    expect(screen.getByTestId('inner').parentElement?.tagName).toBe('LI');
    expect(screen.getAllByRole('list')).toHaveLength(2);
  });
});

describe('List asChild with role and numbering', () => {
  it('marker="none" puts role="list" on the asChild target, and a role on the child is overridden by the Root only when set', () => {
    render(
      <ListRoot asChild marker="none">
        <nav data-testid="root">
          <ListItem asChild>
            <div role="listitem">x</div>
          </ListItem>
        </nav>
      </ListRoot>,
    );
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'list');
    expect(screen.getByTestId('root').tagName).toBe('NAV');
  });

  it('asChild without marker="none" adds no role to the child', () => {
    render(
      <ListRoot asChild>
        <ul data-testid="root" />
      </ListRoot>,
    );
    expect(screen.getByTestId('root')).not.toHaveAttribute('role');
  });

  it('ordered asChild forwards start and reversed to the child ol', () => {
    render(
      <ListRoot asChild ordered start={3} reversed>
        <ol data-testid="root" />
      </ListRoot>,
    );
    expect(screen.getByTestId('root')).toHaveAttribute('start', '3');
    expect(screen.getByTestId('root')).toHaveAttribute('reversed');
  });

  it('an Indicator with a real label can opt back in to the accessibility tree', () => {
    render(
      <ListRoot marker="none">
        <ListItem>
          <ListIndicator aria-hidden="false" aria-label="Done">
            x
          </ListIndicator>
          Task
        </ListItem>
      </ListRoot>,
    );
    expect(screen.getByLabelText('Done')).toHaveAttribute('aria-hidden', 'false');
  });
});
