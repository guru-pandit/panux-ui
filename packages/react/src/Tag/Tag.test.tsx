import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../index';
import { Tag, TagGroup, TagLabel, TagRemoveButton, TagRoot } from './Tag';
import { tagGroupRecipe, tagLabelRecipe, tagRemoveRecipe, tagRootRecipe } from './Tag.css';

const removable = (
  name: string,
  props: Partial<React.ComponentProps<typeof TagRemoveButton>> = {},
) => (
  <Tag.Root key={name} data-testid={`tag-${name}`}>
    <Tag.Label>{name}</Tag.Label>
    <Tag.RemoveButton label={`Remove ${name}`} {...props} />
  </Tag.Root>
);

describe('Tag structure', () => {
  it('renders a span root with the recipe class, a label span and a remove button', () => {
    render(
      <Tag.Root data-testid="root">
        <Tag.Label>Design</Tag.Label>
        <Tag.RemoveButton label="Remove Design" />
      </Tag.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('SPAN');
    expect(root).toHaveClass(tagRootRecipe());
    expect(screen.getByText('Design')).toHaveClass(tagLabelRecipe());
    const button = screen.getByRole('button', { name: 'Remove Design' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-panux-tag-remove', '');
    expect(button).toHaveClass(tagRemoveRecipe());
  });

  it('draws the shared X glyph by default and lets children replace it', () => {
    const { rerender, container } = render(<Tag.RemoveButton label="R" />);
    expect(container.querySelector('svg[data-panux-close-glyph]')).not.toBeNull();
    rerender(
      <Tag.RemoveButton label="R">
        <b data-testid="custom" />
      </Tag.RemoveButton>,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByTestId('custom')).toBeInTheDocument();
  });

  it('renders the group as a named role=group div, focusable by script only', () => {
    render(
      <Tag.Group aria-label="Filters" data-testid="g">
        {removable('a')}
      </Tag.Group>,
    );
    const group = screen.getByRole('group', { name: 'Filters' });
    expect(group.tagName).toBe('DIV');
    expect(group).toHaveAttribute('tabindex', '-1');
    expect(group).toHaveAttribute('data-panux-tag-group', '');
    expect(group).toHaveClass(tagGroupRecipe());
  });

  it('exposes the compound namespace and the flat exports from the barrel', () => {
    expect(Tag).toEqual({
      Root: TagRoot,
      Label: TagLabel,
      RemoveButton: TagRemoveButton,
      Group: TagGroup,
    });
    expect(barrel.Tag).toBe(Tag);
    expect(barrel.TagRoot).toBe(TagRoot);
    expect(barrel.TagRemoveButton).toBe(TagRemoveButton);
  });

  it('emits no data-state and no data attribute on the root', () => {
    render(<Tag.Root data-testid="root" />);
    const names = screen.getByTestId('root').getAttributeNames();
    expect(names.filter((n) => n.startsWith('data-') && n !== 'data-testid')).toEqual([]);
  });
});

describe('Tag axes', () => {
  it.each(['solid', 'subtle', 'outline'] as const)(
    'variant="%s" adds its recipe class',
    (variant) => {
      render(<Tag.Root variant={variant} data-testid="t" />);
      expect(screen.getByTestId('t')).toHaveClass(
        tagRootRecipe.classNames.variants.variant[variant],
      );
    },
  );
  it.each(['sm', 'md', 'lg'] as const)('size="%s" adds its recipe class', (size) => {
    render(<Tag.Root size={size} data-testid="t" />);
    expect(screen.getByTestId('t')).toHaveClass(tagRootRecipe.classNames.variants.size[size]);
  });
  it.each(['accent', 'neutral', 'danger', 'success', 'warning'] as const)(
    'colorScheme="%s" adds its recipe class',
    (colorScheme) => {
      render(<Tag.Root colorScheme={colorScheme} data-testid="t" />);
      expect(screen.getByTestId('t')).toHaveClass(
        tagRootRecipe.classNames.variants.colorScheme[colorScheme],
      );
    },
  );
  it.each(['none', 'sm', 'md', 'lg', 'full'] as const)(
    'radius="%s" adds its recipe class',
    (radius) => {
      render(<Tag.Root radius={radius} data-testid="t" />);
      expect(screen.getByTestId('t')).toHaveClass(tagRootRecipe.classNames.variants.radius[radius]);
    },
  );
  it('defaults live in the recipe: subtle, md, neutral, md', () => {
    render(<Tag.Root data-testid="t" />);
    const el = screen.getByTestId('t');
    expect(el).toHaveClass(tagRootRecipe());
    expect(el).toHaveClass(
      tagRootRecipe.classNames.variants.variant.subtle,
      tagRootRecipe.classNames.variants.size.md,
      tagRootRecipe.classNames.variants.colorScheme.neutral,
      tagRootRecipe.classNames.variants.radius.md,
    );
  });
});

describe('Tag refs, DOM props and asChild', () => {
  it('forwards refs to every part', () => {
    const root = createRef<HTMLSpanElement>();
    const label = createRef<HTMLSpanElement>();
    const button = createRef<HTMLButtonElement>();
    const group = createRef<HTMLDivElement>();
    render(
      <Tag.Group ref={group} aria-label="g">
        <Tag.Root ref={root}>
          <Tag.Label ref={label}>x</Tag.Label>
          <Tag.RemoveButton ref={button} label="r" />
        </Tag.Root>
      </Tag.Group>,
    );
    expect(root.current?.tagName).toBe('SPAN');
    expect(label.current?.tagName).toBe('SPAN');
    expect(button.current?.tagName).toBe('BUTTON');
    expect(group.current?.tagName).toBe('DIV');
  });

  it('spreads DOM props and merges className after the recipe class on every part', () => {
    render(
      <Tag.Group aria-label="g" className="g" id="g">
        <Tag.Root className="r" id="r" title="t">
          <Tag.Label className="l" id="l">
            x
          </Tag.Label>
          <Tag.RemoveButton className="b" id="b" label="rem" name="n" />
        </Tag.Root>
      </Tag.Group>,
    );
    for (const id of ['g', 'r', 'l', 'b']) expect(document.getElementById(id)).toHaveClass(id);
    expect(document.getElementById('r')).toHaveAttribute('title', 't');
    expect(document.getElementById('b')).toHaveAttribute('name', 'n');
  });

  it('renders onto the child with asChild on each part (a link tag, a ul group)', () => {
    render(
      <Tag.Group asChild aria-label="Tags">
        <ul>
          <li>
            <Tag.Root asChild>
              <a href="/x">
                <Tag.Label asChild>
                  <b>Docs</b>
                </Tag.Label>
              </a>
            </Tag.Root>
          </li>
        </ul>
      </Tag.Group>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveClass(tagRootRecipe());
    expect(screen.getByText('Docs').tagName).toBe('B');
    expect(screen.getByRole('list')).toHaveAttribute('data-panux-tag-group', '');
  });

  it('asChild on the remove button makes the child the button and keeps the label name', () => {
    render(
      <Tag.RemoveButton asChild label="Remove x">
        <a href="#x">gone</a>
      </Tag.RemoveButton>,
    );
    const link = screen.getByRole('link', { name: 'Remove x' });
    expect(link).toHaveAttribute('data-panux-tag-remove', '');
  });
});

describe('Tag.RemoveButton: removal order and focus', () => {
  it('calls onClick, then onRemove, then moves focus (in that order)', async () => {
    const calls: string[] = [];
    render(
      <Tag.Group aria-label="g">
        {removable('a', {
          onClick: () => calls.push('click'),
          onRemove: () => {
            calls.push('remove');
            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove a' }));
          },
        })}
        {removable('b')}
      </Tag.Group>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(calls).toEqual(['click', 'remove']);
    expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus();
  });

  it('moves focus to the NEXT remove button in DOM order, synchronously', () => {
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: () => {} })}
        {removable('b', { onRemove: () => {} })}
        {removable('c', { onRemove: () => {} })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
  });

  it('moves focus to the PREVIOUS remove button when the last one is removed', () => {
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: () => {} })}
        {removable('b', { onRemove: () => {} })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
  });

  it('moves focus to the Group when the only Tag is removed', () => {
    render(<Tag.Group aria-label="g">{removable('a', { onRemove: () => {} })}</Tag.Group>);
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('group')).toHaveFocus();
  });

  it('skips a disabled neighbour', () => {
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: () => {} })}
        {removable('b', { disabled: true })}
        {removable('c', { onRemove: () => {} })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
  });

  it('a preventDefault in onClick stops onRemove and the focus move', () => {
    const onRemove = vi.fn();
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onClick: (e) => e.preventDefault(), onRemove })}
        {removable('b', { onRemove: () => {} })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByRole('group')).not.toContainElement(document.activeElement as HTMLElement);
  });

  it('a preventDefault in onRemove opts out of the focus move', () => {
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: (e) => e.preventDefault() })}
        {removable('b', { onRemove: () => {} })}
      </Tag.Group>,
    );
    screen.getByRole('button', { name: 'Remove a' }).focus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
  });

  it('outside a Group focus is not moved', () => {
    render(
      <>
        {removable('a', { onRemove: () => {} })}
        {removable('b', { onRemove: () => {} })}
      </>,
    );
    screen.getByRole('button', { name: 'Remove a' }).focus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
  });

  it('Enter and Space activate it; Tab moves between remove buttons', async () => {
    const onRemove = vi.fn();
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove })}
        {removable('b', { onRemove })}
      </Tag.Group>,
    );
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onRemove).toHaveBeenCalledTimes(2);
    // b was the last remove button, so focus returned to the previous one.
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
    // Delete and Backspace do nothing.
    await user.keyboard('{Delete}{Backspace}');
    expect(onRemove).toHaveBeenCalledTimes(2);
  });

  it('a disabled button is not activated and sets data-disabled', async () => {
    const onRemove = vi.fn();
    render(removable('a', { disabled: true, onRemove }));
    const button = screen.getByRole('button', { name: 'Remove a' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled', '');
    await userEvent.click(button);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('an enabled button has no data-disabled', () => {
    render(removable('a'));
    expect(screen.getByRole('button')).not.toHaveAttribute('data-disabled');
  });

  it('a consumer type or aria-label prop wins over the defaults', () => {
    render(<Tag.RemoveButton label="x" type="submit" aria-label="Explicit" />);
    const button = screen.getByRole('button', { name: 'Explicit' });
    expect(button).toHaveAttribute('type', 'submit');
  });
});

describe('Tag development warning and misuse', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('Tag:remove-empty-label warns for a blank label and still renders', async () => {
    vi.resetModules();
    const { TagRemoveButton: Fresh } = await import('./Tag');
    render(<Fresh label="  " />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('label');
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('does not warn for a real label', async () => {
    vi.resetModules();
    const { TagRemoveButton: Fresh } = await import('./Tag');
    render(<Fresh label="Remove" />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('parts used outside a Root degrade to the default look and do not throw', () => {
    const parts: ReactNode = (
      <>
        <Tag.Label>solo</Tag.Label>
        <Tag.RemoveButton label="solo remove" />
      </>
    );
    expect(() => render(parts)).not.toThrow();
    expect(screen.getByText('solo')).toBeInTheDocument();
  });
});

describe('Tag gap tests: server-safety, state-driven removal, DOM order, asChild parts', () => {
  it('a remove button with no callback attaches no handler: a click moves nothing (server-safe markup)', () => {
    render(
      <Tag.Group aria-label="g">
        {removable('a')}
        {removable('b')}
      </Tag.Group>,
    );
    screen.getByRole('button', { name: 'Remove a' }).focus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
  });

  it('onClick alone (no onRemove) still runs and still moves focus inside a Group', () => {
    const onClick = vi.fn();
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onClick })}
        {removable('b')}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus();
  });

  it('state-driven removal keeps focus on the next button after the removed Tag unmounts', async () => {
    function Demo() {
      const [items, setItems] = useState(['a', 'b', 'c']);
      return (
        <Tag.Group aria-label="g">
          {items.map((n) =>
            removable(n, { onRemove: () => setItems((s) => s.filter((x) => x !== n)) }),
          )}
        </Tag.Group>
      );
    }
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.queryByText('b')).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Remove c' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('group')).toHaveFocus();
  });

  it('focus follows DOM order, also inside dir="rtl"', () => {
    render(
      <div dir="rtl">
        <Tag.Group aria-label="g">
          {removable('a', { onRemove: () => {} })}
          {removable('b', { onRemove: () => {} })}
          {removable('c', { onRemove: () => {} })}
        </Tag.Group>
      </div>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus();
  });

  it('skips a data-disabled neighbour and falls back to the previous, then the group', () => {
    const noop = () => {};
    const { rerender } = render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: noop })}
        {removable('b', { onRemove: noop, 'data-disabled': '' } as never)}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    // the only other button is data-disabled, so focus goes to the group
    expect(screen.getByRole('group')).toHaveFocus();
    rerender(
      <Tag.Group aria-label="g">
        {removable('a', { disabled: true })}
        {removable('b', { onRemove: noop })}
        {removable('c', { disabled: true })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.getByRole('group')).toHaveFocus();
  });

  it('removing the only Tag of a nested Group focuses that nested Group, not the outer one', () => {
    const noop = () => {};
    render(
      <Tag.Group aria-label="outer">
        {removable('a', { onRemove: noop })}
        <Tag.Group aria-label="inner">{removable('b', { onRemove: noop })}</Tag.Group>
        {removable('c', { onRemove: noop })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.getByRole('group', { name: 'inner' })).toHaveFocus();
  });

  it('a nested Group is not reached from the outer Group: next skips b, previous skips b', () => {
    const noop = () => {};
    const { unmount } = render(
      <Tag.Group aria-label="outer">
        {removable('a', { onRemove: noop })}
        <Tag.Group aria-label="inner">{removable('b', { onRemove: noop })}</Tag.Group>
        {removable('c', { onRemove: noop })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove c' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
    unmount();
  });

  it('skips an aria-disabled neighbour', () => {
    const noop = () => {};
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: noop })}
        {removable('b', { onRemove: noop, 'aria-disabled': 'true' })}
        {removable('c', { onRemove: noop })}
      </Tag.Group>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
  });

  it('a synchronous unmount (flushSync) inside onRemove still lands focus on a neighbour', () => {
    function Harness() {
      const [items, setItems] = useState(['a', 'b', 'c']);
      return (
        <Tag.Group aria-label="g">
          {items.map((n) => (
            <Tag.Root key={n}>
              <Tag.Label>{n}</Tag.Label>
              <Tag.RemoveButton
                label={`Remove ${n}`}
                onRemove={() => flushSync(() => setItems((all) => all.filter((x) => x !== n)))}
              />
            </Tag.Root>
          ))}
        </Tag.Group>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove b' }));
    expect(screen.queryByRole('button', { name: 'Remove b' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove c' }));
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(screen.getByRole('group')).toHaveFocus();
  });

  it('Shift+Tab moves to the previous remove button and skips a disabled one', async () => {
    const user = userEvent.setup();
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: () => {} })}
        {removable('b', { disabled: true })}
        {removable('c', { onRemove: () => {} })}
      </Tag.Group>,
    );
    screen.getByRole('button', { name: 'Remove c' }).focus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
  });

  it('Tab skips a disabled remove button and the script-only Group', async () => {
    const user = userEvent.setup();
    render(
      <Tag.Group aria-label="g">
        {removable('a', { onRemove: () => {} })}
        {removable('b', { disabled: true })}
        {removable('c', { onRemove: () => {} })}
      </Tag.Group>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Remove a' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Remove c' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('a consumer role on the Group wins over role=group', () => {
    render(<Tag.Group aria-label="g" role="list" />);
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('forwards refs to the asChild target of every part', () => {
    const root = createRef<HTMLAnchorElement>();
    const label = createRef<HTMLElement>();
    // The ref types are the parts' own (button, div); the rendered targets are an a and a ul.
    const button = createRef<HTMLButtonElement>();
    const group = createRef<HTMLDivElement>();
    render(
      <Tag.Group asChild ref={group} aria-label="g">
        <ul>
          <li>
            <Tag.Root asChild ref={root}>
              <a href="/x">
                <Tag.Label asChild ref={label}>
                  <b>x</b>
                </Tag.Label>
                <Tag.RemoveButton asChild ref={button} label="r">
                  <a href="/r">r</a>
                </Tag.RemoveButton>
              </a>
            </Tag.Root>
          </li>
        </ul>
      </Tag.Group>,
    );
    expect(group.current?.tagName).toBe('UL');
    expect(root.current?.tagName).toBe('A');
    expect(label.current?.tagName).toBe('B');
    expect(button.current?.getAttribute('href')).toBe('/r');
  });

  it('asChild remove button: no built-in glyph, no default type, onRemove still runs', () => {
    const onRemove = vi.fn();
    const { container } = render(
      <Tag.RemoveButton asChild label="Drop" onRemove={onRemove}>
        <span role="button" tabIndex={0}>
          drop
        </span>
      </Tag.RemoveButton>,
    );
    const el = screen.getByRole('button', { name: 'Drop' });
    expect(el).not.toHaveAttribute('type');
    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(el);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('a Tag.Root asChild child keeps its own className and merges the recipe class', () => {
    render(
      <Tag.Root asChild className="mine" variant="solid">
        <a href="/x" className="own">
          x
        </a>
      </Tag.Root>,
    );
    expect(screen.getByRole('link')).toHaveClass(
      'own',
      'mine',
      tagRootRecipe({ variant: 'solid' }),
    );
  });
});

describe('Tag gap tests: development warning edge cases', () => {
  it('warns once for a missing or non-string label and not again on re-render', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { TagRemoveButton: Fresh } = await import('./Tag');
    const { rerender } = render(<Fresh label={undefined as unknown as string} />);
    rerender(<Fresh label="" />);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
