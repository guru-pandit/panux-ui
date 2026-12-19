import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { DataList, DataListItem, DataListLabel, DataListRoot, DataListValue } from './DataList';
import {
  dataListItemRecipe,
  dataListLabelRecipe,
  dataListRootRecipe,
  dataListValueRecipe,
} from './DataList.css';
import * as barrel from '../index';

const sample = (
  <DataList.Root data-testid="root">
    <DataList.Item data-testid="item">
      <DataList.Label>Name</DataList.Label>
      <DataList.Value>Ada</DataList.Value>
    </DataList.Item>
  </DataList.Root>
);

describe('DataList structure', () => {
  it('renders dl, div, dt and dd with the recipe classes', () => {
    render(sample);
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('DL');
    expect(root).toHaveClass(dataListRootRecipe());
    expect(screen.getByTestId('item').tagName).toBe('DIV');
    expect(screen.getByTestId('item')).toHaveClass(dataListItemRecipe());
    expect(screen.getByText('Name').tagName).toBe('DT');
    expect(screen.getByText('Name')).toHaveClass(dataListLabelRecipe());
    expect(screen.getByText('Ada').tagName).toBe('DD');
    expect(screen.getByText('Ada')).toHaveClass(dataListValueRecipe());
    expect(root.firstElementChild).toBe(screen.getByTestId('item'));
  });

  it('is exported from the barrel, with the parts under both names', () => {
    expect(barrel.DataList).toBe(DataList);
    expect(barrel.DataListRoot).toBe(DataListRoot);
    expect(DataList.Item).toBe(DataListItem);
    expect(DataList.Label).toBe(DataListLabel);
    expect(DataList.Value).toBe(DataListValue);
  });

  it('merges a consumer className after the recipe class on every part', () => {
    render(
      <DataList.Root className="r" data-testid="root">
        <DataList.Item className="i" data-testid="item">
          <DataList.Label className="l">L</DataList.Label>
          <DataList.Value className="v">V</DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    expect(screen.getByTestId('root')).toHaveClass('r', dataListRootRecipe());
    expect(screen.getByTestId('item')).toHaveClass('i', dataListItemRecipe());
    expect(screen.getByText('L')).toHaveClass('l', dataListLabelRecipe());
    expect(screen.getByText('V')).toHaveClass('v', dataListValueRecipe());
  });

  it('spreads DOM props and data attributes on every part', () => {
    render(
      <DataList.Root id="r" aria-label="Facts" data-testid="root">
        <DataList.Item id="i" lang="de">
          <DataList.Label id="l" title="t">
            L
          </DataList.Label>
          <DataList.Value id="v" data-x="1">
            V
          </DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'r');
    expect(screen.getByTestId('root')).toHaveAttribute('aria-label', 'Facts');
    expect(screen.getByText('L')).toHaveAttribute('title', 't');
    expect(screen.getByText('V')).toHaveAttribute('data-x', '1');
    expect(screen.getByText('V').parentElement).toHaveAttribute('lang', 'de');
  });
});

describe('DataList axes and data attributes', () => {
  it('defaults to vertical with data-orientation and no data-stack-below', () => {
    render(sample);
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-orientation', 'vertical');
    expect(root).not.toHaveAttribute('data-stack-below');
    expect(root).toHaveClass(dataListRootRecipe({ orientation: 'vertical' }));
  });

  it.each(['vertical', 'horizontal'] as const)('orientation="%s"', (orientation) => {
    render(<DataList.Root orientation={orientation} data-testid="root" />);
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-orientation', orientation);
    expect(root).toHaveClass(dataListRootRecipe({ orientation }));
  });

  it.each(['plain', 'divided'] as const)('variant="%s" adds its recipe class', (variant) => {
    render(<DataList.Root variant={variant} data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveClass(dataListRootRecipe({ variant }));
  });

  it.each(['sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    render(<DataList.Root size={size} data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveClass(dataListRootRecipe({ size }));
  });

  it.each(['sm', 'md'] as const)('stackBelow="%s" sets data-stack-below', (stackBelow) => {
    render(<DataList.Root orientation="horizontal" stackBelow={stackBelow} data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveAttribute('data-stack-below', stackBelow);
  });

  it('emits no data-state and no other data attribute of its own', () => {
    render(<DataList.Root stackBelow="sm" data-testid="root" />);
    const names = screen
      .getByTestId('root')
      .getAttributeNames()
      .filter((n) => n.startsWith('data-') && n !== 'data-testid');
    expect(names.sort()).toEqual(['data-orientation', 'data-stack-below']);
  });

  it('a consumer data-orientation prop wins over the computed one', () => {
    render(<DataList.Root data-orientation="custom" data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveAttribute('data-orientation', 'custom');
  });
});

describe('DataList refs', () => {
  it('forwards a ref to every part element', () => {
    const root = createRef<HTMLDListElement>();
    const item = createRef<HTMLDivElement>();
    const label = createRef<HTMLElement>();
    const value = createRef<HTMLElement>();
    render(
      <DataList.Root ref={root}>
        <DataList.Item ref={item}>
          <DataList.Label ref={label}>L</DataList.Label>
          <DataList.Value ref={value}>V</DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    expect(root.current?.tagName).toBe('DL');
    expect(item.current?.tagName).toBe('DIV');
    expect(label.current?.tagName).toBe('DT');
    expect(value.current?.tagName).toBe('DD');
  });
});

describe('DataList asChild', () => {
  it('every part renders onto its child, keeping classes, props and the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <DataList.Root asChild stackBelow="md" orientation="horizontal">
        <section data-testid="root" className="child">
          <DataList.Item asChild>
            <article data-testid="item">
              <DataList.Label asChild>
                <span data-testid="label">L</span>
              </DataList.Label>
              <DataList.Value asChild ref={ref} className="mine">
                <p data-testid="value">V</p>
              </DataList.Value>
            </article>
          </DataList.Item>
        </section>
      </DataList.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('SECTION');
    expect(root).toHaveClass('child', dataListRootRecipe({ orientation: 'horizontal' }));
    expect(root).toHaveAttribute('data-orientation', 'horizontal');
    expect(root).toHaveAttribute('data-stack-below', 'md');
    expect(screen.getByTestId('item').tagName).toBe('ARTICLE');
    expect(screen.getByTestId('item')).toHaveClass(dataListItemRecipe());
    expect(screen.getByTestId('label')).toHaveClass(dataListLabelRecipe());
    const value = screen.getByTestId('value');
    expect(value).toHaveClass('mine', dataListValueRecipe());
    expect(ref.current).toBe(value);
  });
});

describe('DataList misuse', () => {
  it('parts outside a Root still render with their recipe class and do not throw', () => {
    render(
      <>
        <DataList.Item data-testid="i">x</DataList.Item>
        <DataList.Label data-testid="l">y</DataList.Label>
        <DataList.Value data-testid="v">z</DataList.Value>
      </>,
    );
    expect(screen.getByTestId('i')).toHaveClass(dataListItemRecipe());
    expect(screen.getByTestId('l')).toHaveClass(dataListLabelRecipe());
    expect(screen.getByTestId('v')).toHaveClass(dataListValueRecipe());
  });

  it('supports several values for one label', () => {
    render(
      <DataList.Root>
        <DataList.Item>
          <DataList.Label>Email</DataList.Label>
          <DataList.Value>a@x.test</DataList.Value>
          <DataList.Value>b@x.test</DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    expect(screen.getAllByText(/x\.test/)).toHaveLength(2);
  });
});

describe('DataList stackBelow and layout contract (jsdom pins the markup the CSS keys off)', () => {
  it('stackBelow on a vertical list still writes data-stack-below (the attribute is orientation-agnostic; only a horizontal list becomes a container)', () => {
    render(<DataList.Root stackBelow="sm" data-testid="root" />);
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-orientation', 'vertical');
    expect(root).toHaveAttribute('data-stack-below', 'sm');
  });

  it('removing stackBelow on rerender removes the attribute', () => {
    const { rerender } = render(<DataList.Root stackBelow="md" data-testid="root" />);
    expect(screen.getByTestId('root')).toHaveAttribute('data-stack-below', 'md');
    rerender(<DataList.Root data-testid="root" />);
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-stack-below');
  });

  it('a horizontal Item keeps its children in source order: one dt, then every dd (the CSS places every dd in the value column)', () => {
    render(
      <DataList.Root orientation="horizontal">
        <DataList.Item data-testid="item">
          <DataList.Label>Email</DataList.Label>
          <DataList.Value>a@x.test</DataList.Value>
          <DataList.Value>b@x.test</DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    const tags = Array.from(screen.getByTestId('item').children).map((el) => el.tagName);
    expect(tags).toEqual(['DT', 'DD', 'DD']);
  });

  it('Value keeps rich direct children untouched (block elements render as given)', () => {
    render(
      <DataList.Root>
        <DataList.Item>
          <DataList.Label>Notes</DataList.Label>
          <DataList.Value data-testid="value">
            <p>One</p>
            <p>Two</p>
          </DataList.Value>
        </DataList.Item>
      </DataList.Root>,
    );
    expect(screen.getByTestId('value').querySelectorAll(':scope > p')).toHaveLength(2);
  });
});
