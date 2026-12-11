import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useRef, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDismissable } from '../useDismissable/useDismissable';
import { SelectItem, SelectItemText } from './Select';
import {
  content,
  flush,
  highlightedValue,
  isOpen,
  item,
  native,
  SelectFixture,
  trigger,
} from './selectTestUtils';

/*
 * Cross-cutting gap tests for the select entry: StrictMode double effects,
 * open/value controlled in combination, flags that change while the list is
 * open, an unmount while open, touch and pen on items, two selects, and a
 * dangling `aria-activedescendant`.
 */

/** A stand-in for a Dialog: one layer on the shared stack that closes itself (core has no Dialog yet). */
function Overlay({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  useDismissable(ref, {
    enabled: open,
    onDismiss: () => {
      onClose?.();
      setOpen(false);
    },
  });
  return open ? (
    <div ref={ref} data-testid="overlay">
      {children}
    </div>
  ) : null;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Select under StrictMode', () => {
  it('opens, moves, chooses and closes once; onValueChange and onOpenChange fire exactly once each', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <StrictMode>
        <SelectFixture onValueChange={onValueChange} onOpenChange={onOpenChange} />
      </StrictMode>,
    );
    trigger().focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onValueChange.mock.calls).toEqual([['apricot']]);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(native().value).toBe('apricot');
  });

  it('the hidden select lists each option once (no double registration from the double effect)', async () => {
    render(
      <StrictMode>
        <SelectFixture />
      </StrictMode>,
    );
    await flush();
    const values = [...native().options].map((option) => option.value);
    expect(values).toEqual(['', 'apple', 'apricot', 'banana', 'cherry', 'date', 'elderberry']);
  });

  it('is on the layer stack once: the first Escape closes the select, the second only the overlay', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <StrictMode>
        <Overlay onClose={onClose}>
          <SelectFixture />
        </Overlay>
      </StrictMode>,
    );
    await user.click(trigger());
    expect(isOpen()).toBe(true);
    await user.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('defaultOpen starts open with a highlight and positions once mounted', async () => {
    render(
      <StrictMode>
        <SelectFixture defaultOpen defaultValue="date" />
      </StrictMode>,
    );
    await flush();
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('date');
    expect(content().style.position).toBe('fixed');
  });
});

describe('Select: value and open controlled together', () => {
  it('a choice in a controlled open list reports both changes, and nothing moves until the parent says so', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(<SelectFixture open value="apple" onValueChange={onValueChange} onOpenChange={onOpenChange} />);
    await flush();
    await user.click(item('banana'));
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(isOpen()).toBe(true);
    expect(item('apple')).toHaveAttribute('aria-selected', 'true');
    expect(native().value).toBe('apple');
  });

  it('a parent that applies both changes closes the list on the new value, and the hidden select follows', async () => {
    const user = userEvent.setup();
    function Parent() {
      const [open, setOpen] = useState(true);
      const [value, setValue] = useState('apple');
      return <SelectFixture open={open} onOpenChange={setOpen} value={value} onValueChange={setValue} />;
    }
    render(<Parent />);
    await flush();
    await user.click(item('date'));
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveTextContent('Date');
    expect(native().value).toBe('date');
  });

  it('a controlled value changed from outside moves the selection, the text and the hidden select', async () => {
    const { rerender } = render(<SelectFixture value="apple" />);
    await flush();
    expect(trigger()).toHaveTextContent('Apple');
    rerender(<SelectFixture value="elderberry" />);
    await flush();
    expect(trigger()).toHaveTextContent('Elderberry');
    expect(native().value).toBe('elderberry');
    expect(item('elderberry')).toHaveAttribute('aria-selected', 'true');
    expect(item('apple')).toHaveAttribute('aria-selected', 'false');
  });

  it('defaultOpen with defaultValue highlights the selected item and reports nothing on mount', async () => {
    const onOpenChange = vi.fn();
    render(<SelectFixture defaultOpen defaultValue="banana" onOpenChange={onOpenChange} />);
    await flush();
    expect(highlightedValue()).toBe('banana');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(item('banana').id);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('Select: flags that change while the list is open', () => {
  it('turning disabled on while open: a click on an item and Enter no longer choose', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<SelectFixture defaultOpen onValueChange={onValueChange} />);
    await flush();
    rerender(<SelectFixture defaultOpen disabled onValueChange={onValueChange} />);
    await flush();
    fireEvent.click(item('banana'));
    fireEvent.keyDown(trigger(), { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(native().value).toBe('');
  });

  it('turning read-only on while open: choosing is blocked and the value stays', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<SelectFixture defaultOpen defaultValue="apple" onValueChange={onValueChange} />);
    await flush();
    rerender(<SelectFixture defaultOpen readOnly defaultValue="apple" onValueChange={onValueChange} />);
    await flush();
    fireEvent.click(item('date'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveTextContent('Apple');
  });
});

describe('Select: unmount while open', () => {
  it('leaves nothing behind (no list in the body, no console error) and a stray resize does nothing', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(<SelectFixture defaultOpen />);
    await flush();
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    unmount();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(errors).not.toHaveBeenCalled();
  });

  it('unmounting while open releases the layer: Escape then reaches the overlay below', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    function Host() {
      const [shown, setShown] = useState(true);
      return (
        <Overlay onClose={onClose}>
          <button type="button" data-testid="remove" onClick={() => setShown(false)}>
            remove
          </button>
          {shown ? <SelectFixture defaultOpen /> : null}
        </Overlay>
      );
    }
    render(<Host />);
    await flush();
    fireEvent.click(screen.getByTestId('remove'));
    await flush();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Select: touch, pen and two selects', () => {
  it('a touch tap on an item chooses it (the click is the commit, the press alone is not)', async () => {
    const onValueChange = vi.fn();
    render(<SelectFixture defaultOpen onValueChange={onValueChange} />);
    await flush();
    fireEvent.pointerDown(item('banana'), { pointerType: 'touch' });
    fireEvent.pointerUp(item('banana'), { pointerType: 'touch' });
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.click(item('banana'));
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(isOpen()).toBe(false);
  });

  it('a pen hover highlights like a mouse', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    fireEvent.pointerMove(item('date'), { pointerType: 'pen' });
    expect(highlightedValue()).toBe('date');
  });

  it('a mouse press on an item alone does not choose it, and never takes focus off the trigger', async () => {
    const onValueChange = vi.fn();
    render(<SelectFixture defaultOpen onValueChange={onValueChange} />);
    await flush();
    trigger().focus();
    fireEvent.mouseDown(item('banana'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
  });

  it('opening a second select by its trigger closes the first (a press outside the first list)', async () => {
    render(
      <>
        <SelectFixture />
        <SelectFixture />
      </>,
    );
    const [first, second] = screen.getAllByRole('combobox') as [HTMLElement, HTMLElement];
    fireEvent.pointerDown(first, { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(first, { pointerType: 'mouse' });
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    fireEvent.pointerDown(second, { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(second, { pointerType: 'mouse' });
    fireEvent.click(second);
    await flush();
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(second).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('Select: aria-activedescendant never dangles', () => {
  it('when the highlighted item unmounts, the attribute points at an element that exists', async () => {
    function Host() {
      const [show, setShow] = useState(true);
      return (
        <>
          <button type="button" data-testid="drop" onClick={() => setShow(false)}>
            drop
          </button>
          <SelectFixture
            defaultOpen
            defaultValue="apricot"
            itemsNode={
              <>
                <SelectItem value="apple" data-testid="item-apple">
                  <SelectItemText>Apple</SelectItemText>
                </SelectItem>
                {show ? (
                  <SelectItem value="apricot" data-testid="item-apricot">
                    <SelectItemText>Apricot</SelectItemText>
                  </SelectItem>
                ) : null}
                <SelectItem value="banana" data-testid="item-banana">
                  <SelectItemText>Banana</SelectItemText>
                </SelectItem>
              </>
            }
          />
        </>
      );
    }
    render(<Host />);
    await flush();
    expect(highlightedValue()).toBe('apricot');
    fireEvent.click(screen.getByTestId('drop'));
    await flush();
    const active = trigger().getAttribute('aria-activedescendant');
    expect(active).not.toBeNull();
    expect(document.getElementById(active as string)).not.toBeNull();
    expect(document.getElementById(active as string)).toHaveAttribute('role', 'option');
  });

  it('when the open list loses every item the attribute is removed instead of dangling', async () => {
    function Host() {
      const [show, setShow] = useState(true);
      return (
        <>
          <button type="button" data-testid="drop" onClick={() => setShow(false)}>
            drop
          </button>
          <SelectFixture defaultOpen items={show ? undefined : []} />
        </>
      );
    }
    render(<Host />);
    await flush();
    expect(trigger().getAttribute('aria-activedescendant')).not.toBeNull();
    fireEvent.click(screen.getByTestId('drop'));
    await flush();
    expect(trigger()).not.toHaveAttribute('aria-activedescendant');
  });
});
