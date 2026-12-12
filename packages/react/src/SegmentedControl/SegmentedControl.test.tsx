import { FieldDescription, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as SegmentedControlModule from './SegmentedControl';
import {
  SegmentedControl,
  SegmentedControlItem,
  SegmentedControlRoot,
  type SegmentedControlRootProps,
} from './SegmentedControl';
import { SEGMENTED_CONTROL_DEFAULTS, segmentedControlItem, segmentedControlRecipe } from './SegmentedControl.css';

const VARIANTS = ['solid', 'outline'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

beforeEach(() => {
  // A throwing render logs through React; keep the output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function Full(props: SegmentedControlRootProps & { disabledItem?: string }) {
  const { disabledItem, ...root } = props;
  return (
    <SegmentedControl.Root data-testid="root" name="view" aria-label="View" {...root}>
      {['list', 'grid', 'board'].map((value) => (
        <SegmentedControl.Item key={value} value={value} disabled={value === disabledItem} data-testid={`item-${value}`}>
          {value}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl.Root>
  );
}

const root = () => screen.getByTestId('root');
const radio = (value: string) => screen.getByRole('radio', { name: value }) as HTMLInputElement;

describe('SegmentedControl exports', () => {
  it('exports the parts as named exports and as a compound namespace, and nothing else at runtime', () => {
    expect(Object.keys(SegmentedControlModule).sort()).toEqual(['SegmentedControl', 'SegmentedControlItem', 'SegmentedControlRoot']);
    expect(SegmentedControl.Root).toBe(SegmentedControlRoot);
    expect(SegmentedControl.Item).toBe(SegmentedControlItem);
  });
});

describe('SegmentedControl structure and recipe classes', () => {
  it('renders a radiogroup of native radios with the recipe classes, horizontal by default', () => {
    render(<Full />);
    expect(root()).toHaveAttribute('role', 'radiogroup');
    expect(root()).toHaveAttribute('data-orientation', 'horizontal');
    expect(root().className).toBe(segmentedControlRecipe());
    expect(segmentedControlRecipe()).toBe(segmentedControlRecipe(SEGMENTED_CONTROL_DEFAULTS));
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByTestId('item-list').className).toBe(segmentedControlItem);
  });

  it('renders the internal indicator as the last child of the root, aria-hidden, with no data-measured in jsdom (no layout)', () => {
    render(<Full defaultValue="list" />);
    const indicator = root().lastElementChild as HTMLElement;
    expect(indicator).toHaveAttribute('data-panux-segmented-control-indicator');
    expect(indicator).toHaveAttribute('aria-hidden', 'true');
    expect(indicator).not.toHaveAttribute('data-measured');
  });

  it.each(
    VARIANTS.flatMap((variant) => SIZES.map((size) => [variant, size] as const)),
  )('variant="%s" size="%s" carries exactly its recipe classes', (variant, size) => {
    render(<Full variant={variant} size={size} />);
    expect(root().className).toBe(segmentedControlRecipe({ variant, size }));
  });

  it.each(RADII)('radius="%s" carries exactly its recipe classes', (radius) => {
    render(<Full radius={radius} />);
    expect(root().className).toBe(segmentedControlRecipe({ radius }));
  });

  it.each(SCHEMES)('colorScheme="%s" carries exactly its recipe classes', (colorScheme) => {
    render(<Full colorScheme={colorScheme} />);
    expect(root().className).toBe(segmentedControlRecipe({ colorScheme }));
  });

  it('merges a consumer className after the recipe classes on both parts', () => {
    render(
      <SegmentedControl.Root data-testid="root" className="mine" aria-label="x">
        <SegmentedControl.Item value="a" className="mine-item" data-testid="a">
          a
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    expect(root().className).toBe(`${segmentedControlRecipe()} mine`);
    expect(screen.getByTestId('a').className).toBe(`${segmentedControlItem} mine-item`);
  });

  it('does not forward its axes to the DOM', () => {
    render(<Full variant="outline" size="lg" radius="full" colorScheme="danger" />);
    for (const name of ['variant', 'size', 'radius', 'colorscheme']) {
      expect(root().hasAttribute(name), name).toBe(false);
    }
  });

  it('keeps every default in the recipe: no prop default in the source', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const source = readFileSync(resolve(__dirname, 'SegmentedControl.tsx'), 'utf8');
    const destructure = /function SegmentedControlRoot\(\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
    expect(destructure).toContain('variant');
    expect(destructure).not.toMatch(/=/);
  });

  it('forwards DOM props and the vertical orientation', () => {
    render(<Full orientation="vertical" id="seg" title="t" data-extra="1" />);
    expect(root()).toHaveAttribute('data-orientation', 'vertical');
    expect(root()).toHaveAttribute('id', 'seg');
    expect(root()).toHaveAttribute('title', 't');
    expect(root()).toHaveAttribute('data-extra', '1');
  });
});

describe('SegmentedControl state', () => {
  it('selects nothing by default: no segment is auto-selected', () => {
    render(<Full />);
    for (const value of ['list', 'grid', 'board']) expect(radio(value).checked).toBe(false);
    expect(root().querySelector('[data-checked]')).toBeNull();
  });

  it('uncontrolled: starts from defaultValue, then follows a click and reports onValueChange', async () => {
    const onValueChange = vi.fn();
    render(<Full defaultValue="grid" onValueChange={onValueChange} />);
    expect(radio('grid').checked).toBe(true);
    expect(screen.getByTestId('item-grid')).toHaveAttribute('data-checked', '');
    await userEvent.setup().click(screen.getByText('board'));
    expect(radio('board').checked).toBe(true);
    expect(screen.getByTestId('item-board')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('item-grid')).not.toHaveAttribute('data-checked');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('board');
  });

  it('controlled: follows the value prop and does not move on its own', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Full value="list" onValueChange={onValueChange} />);
    await userEvent.setup().click(screen.getByText('grid'));
    expect(onValueChange).toHaveBeenCalledWith('grid');
    expect(radio('list').checked).toBe(true);
    rerender(<Full value="grid" onValueChange={onValueChange} />);
    expect(radio('grid').checked).toBe(true);
  });

  it('controlled by state: a parent re-render keeps the choice', async () => {
    function Parent() {
      const [value, setValue] = useState('list');
      return <Full value={value} onValueChange={setValue} />;
    }
    render(<Parent />);
    await userEvent.setup().click(screen.getByText('board'));
    expect(radio('board').checked).toBe(true);
  });
});

describe('SegmentedControl keyboard (the native radio behaviour)', () => {
  it('is one tab stop: Tab lands on the selected segment, arrows move and select and wrap, Space selects', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <button type="button">before</button>
        <Full defaultValue="grid" onValueChange={onValueChange} />
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    await user.tab();
    expect(radio('grid')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(radio('board')).toHaveFocus();
    expect(radio('board').checked).toBe(true);
    await user.keyboard('{ArrowRight}');
    expect(radio('list')).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith('list');
    await user.keyboard('{ArrowLeft}');
    expect(radio('board')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(radio('list')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(radio('board')).toHaveFocus();
    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
  });

  it('skips a disabled segment with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<Full defaultValue="list" disabledItem="grid" />);
    await user.tab();
    expect(radio('list')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(radio('board')).toHaveFocus();
    expect(radio('grid').checked).toBe(false);
  });

  it('a disabled segment carries data-disabled and cannot be clicked into', async () => {
    const onValueChange = vi.fn();
    render(<Full disabledItem="grid" onValueChange={onValueChange} />);
    expect(screen.getByTestId('item-grid')).toHaveAttribute('data-disabled', '');
    await userEvent.setup().click(screen.getByText('grid'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a read-only group does not change on a click and says so', async () => {
    const onValueChange = vi.fn();
    render(<Full readOnly defaultValue="list" onValueChange={onValueChange} />);
    expect(root()).toHaveAttribute('aria-readonly', 'true');
    expect(root()).toHaveAttribute('data-readonly', '');
    await userEvent.setup().click(screen.getByText('grid'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio('list').checked).toBe(true);
  });
});

describe('SegmentedControl group states', () => {
  it('reflects invalid, required and disabled on the group, with aria-invalid', () => {
    render(<Full invalid required disabled />);
    expect(root()).toHaveAttribute('data-invalid', '');
    expect(root()).toHaveAttribute('aria-invalid', 'true');
    expect(root()).toHaveAttribute('data-required', '');
    expect(root()).toHaveAttribute('data-disabled', '');
    expect(radio('list')).toBeDisabled();
    expect(radio('list')).toHaveAttribute('data-disabled', '');
  });
});

describe('SegmentedControl form participation', () => {
  it('submits the selected value under name, and nothing while none is selected', () => {
    const { container } = render(
      <form>
        <Full defaultValue="grid" />
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    expect(new FormData(form).get('view')).toBe('grid');
    fireEvent.click(radio('board'));
    expect(new FormData(form).get('view')).toBe('board');
  });

  it('submits nothing while no segment is selected', () => {
    const { container } = render(
      <form>
        <Full />
      </form>,
    );
    expect(new FormData(container.querySelector('form') as HTMLFormElement).has('view')).toBe(false);
  });

  it('an uncontrolled group returns to its default when the form resets', async () => {
    const { container } = render(
      <form>
        <Full defaultValue="list" />
      </form>,
    );
    await userEvent.setup().click(screen.getByText('board'));
    expect(radio('board').checked).toBe(true);
    await act(async () => {
      (container.querySelector('form') as HTMLFormElement).reset();
    });
    expect(radio('list').checked).toBe(true);
    expect(radio('board').checked).toBe(false);
  });

  it('a required group blocks native validity until one is chosen', () => {
    const { container } = render(
      <form>
        <Full required />
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    expect(form.checkValidity()).toBe(false);
    fireEvent.click(radio('grid'));
    expect(form.checkValidity()).toBe(true);
  });
});

describe('SegmentedControl in a Field', () => {
  it('is named by the Field label and described by the Field description', () => {
    render(
      <FieldRoot>
        <FieldLabel>View</FieldLabel>
        <FieldDescription data-testid="description">How rows are shown</FieldDescription>
        <Full aria-label={undefined} />
      </FieldRoot>,
    );
    const group = screen.getByRole('radiogroup', { name: 'View' });
    expect(group).toBe(root());
    expect(group.getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
  });
});

describe('SegmentedControl asChild and refs', () => {
  it('forwards the ref to the Root div and to the Item span', () => {
    const rootRef = createRef<HTMLDivElement>();
    const itemRef = createRef<HTMLSpanElement>();
    render(
      <SegmentedControl.Root ref={rootRef} aria-label="x">
        <SegmentedControl.Item ref={itemRef} value="a">
          a
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    expect(rootRef.current).toBeInstanceOf(HTMLDivElement);
    expect(rootRef.current).toHaveAttribute('role', 'radiogroup');
    expect(itemRef.current).toBeInstanceOf(HTMLSpanElement);
  });

  it('asChild on the Root makes the child the radiogroup, with the recipe class and the indicator inside', () => {
    render(
      <SegmentedControl.Root asChild aria-label="x">
        <section data-testid="root" className="mine">
          <SegmentedControl.Item value="a">a</SegmentedControl.Item>
        </section>
      </SegmentedControl.Root>,
    );
    expect(root().tagName).toBe('SECTION');
    expect(root()).toHaveAttribute('role', 'radiogroup');
    expect(root().className).toBe(`${segmentedControlRecipe()} mine`);
    expect(root().querySelector('[data-panux-segmented-control-indicator]')).not.toBeNull();
  });

  it('asChild on the Item makes the child the segment, with the recipe class and the radio inside', () => {
    render(
      <SegmentedControl.Root aria-label="x" defaultValue="a">
        <SegmentedControl.Item value="a" asChild>
          <b data-testid="seg" className="mine">
            Alpha
          </b>
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    const seg = screen.getByTestId('seg');
    expect(seg.tagName).toBe('B');
    expect(seg.className).toBe(`${segmentedControlItem} mine`);
    expect(seg).toHaveAttribute('data-checked', '');
    expect(seg.querySelector('input[type="radio"]')).not.toBeNull();
    expect(screen.getByRole('radio', { name: 'Alpha' })).toBeChecked();
  });
});

describe('SegmentedControl icon-only and icon plus text segments', () => {
  it('names an icon-only segment through aria-label on its radio', () => {
    render(
      <SegmentedControl.Root aria-label="Align">
        <SegmentedControl.Item value="l" aria-label="Left">
          <svg aria-hidden="true" width="16" height="16" />
        </SegmentedControl.Item>
        <SegmentedControl.Item value="r" aria-label="Right">
          <svg aria-hidden="true" width="16" height="16" />
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    expect(screen.getByRole('radio', { name: 'Left' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Right' })).toBeInTheDocument();
  });

  it('an icon plus text segment is named by its text', () => {
    render(
      <SegmentedControl.Root aria-label="View">
        <SegmentedControl.Item value="l">
          <svg aria-hidden="true" width="16" height="16" />
          List
        </SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    expect(screen.getByRole('radio', { name: 'List' })).toBeInTheDocument();
  });
});

describe('SegmentedControl compound misuse', () => {
  it('throws a clear error when an Item is rendered outside a Root', () => {
    expect(() =>
      render(
        <SegmentedControl.Item value="a">a</SegmentedControl.Item>,
      ),
    ).toThrow('RadioItem must be rendered inside RadioGroup');
  });
});
