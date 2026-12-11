import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectItem, SelectItemText } from './Select';
import { flush, highlightedValue, isOpen, item, SelectFixture, trigger } from './selectTestUtils';

describe('Select pointer: opening', () => {
  it('a mouse opens on pointerdown, before any click', () => {
    render(<SelectFixture />);
    fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 0 });
    expect(isOpen()).toBe(true);
    expect(trigger()).toHaveFocus();
  });

  it('a pen opens on pointerdown too', () => {
    render(<SelectFixture />);
    fireEvent.pointerDown(trigger(), { pointerType: 'pen', button: 0 });
    expect(isOpen()).toBe(true);
  });

  it('the click that completes a mouse press does not close the list again', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    expect(isOpen()).toBe(true);
  });

  it('a second mouse press closes it', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    await user.click(trigger());
    expect(isOpen()).toBe(false);
  });

  it('a touch press does not open; the click that follows does', () => {
    render(<SelectFixture />);
    fireEvent.pointerDown(trigger(), { pointerType: 'touch', button: 0 });
    expect(isOpen()).toBe(false);
    fireEvent.pointerUp(trigger(), { pointerType: 'touch' });
    fireEvent.click(trigger());
    expect(isOpen()).toBe(true);
  });

  it('a touch that turns into a scroll (pointercancel, no click) never opens', () => {
    render(<SelectFixture />);
    fireEvent.pointerDown(trigger(), { pointerType: 'touch', button: 0 });
    fireEvent.pointerCancel(trigger(), { pointerType: 'touch' });
    expect(isOpen()).toBe(false);
  });

  it('a touch tap on an open trigger closes it', () => {
    render(<SelectFixture defaultOpen />);
    fireEvent.pointerDown(trigger(), { pointerType: 'touch', button: 0 });
    fireEvent.click(trigger());
    expect(isOpen()).toBe(false);
  });

  it('the secondary button and Ctrl-click do not open', () => {
    render(<SelectFixture />);
    fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 2 });
    fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 0, ctrlKey: true });
    expect(isOpen()).toBe(false);
  });

  it('a stale mouse press (released elsewhere, no click) does not swallow a later assistive click', async () => {
    vi.useFakeTimers();
    try {
      render(<SelectFixture />);
      fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(document.body, { pointerType: 'mouse' });
      vi.advanceTimersByTime(5);
      expect(isOpen()).toBe(true);
      fireEvent.click(trigger());
      expect(isOpen()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('read-only focuses on a press but does not open', () => {
    render(<SelectFixture readOnly />);
    fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 0 });
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveFocus();
  });

  it('a consumer onPointerDown that prevents default stops the open', () => {
    render(<SelectFixture triggerProps={{ onPointerDown: (event) => event.preventDefault() }} />);
    fireEvent.pointerDown(trigger(), { pointerType: 'mouse', button: 0 });
    expect(isOpen()).toBe(false);
  });
});

describe('Select pointer: items', () => {
  it('hovering highlights an item; moving to another moves it', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    await user.hover(item('banana'));
    expect(highlightedValue()).toBe('banana');
    await user.hover(item('date'));
    expect(highlightedValue()).toBe('date');
  });

  it('a disabled item is not highlighted by hover', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    await user.hover(item('apricot'));
    await user.hover(item('cherry'));
    expect(highlightedValue()).toBe('apricot');
  });

  it('a touch move does not highlight', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    fireEvent.pointerMove(item('date'), { pointerType: 'touch' });
    expect(highlightedValue()).toBe('apple');
  });

  it('hover then ArrowDown continues from the hovered item', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    await user.hover(item('banana'));
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('date');
  });

  it('a click selects, closes, and keeps focus on the trigger', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<SelectFixture onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(item('date'));
    expect(onValueChange).toHaveBeenCalledWith('date');
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveFocus();
  });

  it('a click that a consumer handler prevents does not select', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <SelectFixture
        onValueChange={onValueChange}
        itemsNode={
          <SelectItem value="a" data-testid="item-a" onClick={(event) => event.preventDefault()}>
            <SelectItemText>A</SelectItemText>
          </SelectItem>
        }
      />,
    );
    await user.click(trigger());
    await user.click(screen.getByTestId('item-a'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Select pointer: labels', () => {
  it('a click on a <label for> focuses the trigger without opening it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="fruit" data-testid="label">
          Fruit label
        </label>
        <SelectFixture triggerProps={{ id: 'fruit' }} />
      </>,
    );
    await user.click(screen.getByTestId('label'));
    expect(trigger()).toHaveFocus();
    expect(isOpen()).toBe(false);
  });

  it('a second label click still does not open, and a later real tap still does', async () => {
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="fruit" data-testid="label">
          Fruit label
        </label>
        <SelectFixture triggerProps={{ id: 'fruit' }} />
      </>,
    );
    await user.click(screen.getByTestId('label'));
    await user.click(screen.getByTestId('label'));
    expect(isOpen()).toBe(false);
    fireEvent.click(trigger());
    expect(isOpen()).toBe(true);
  });

  it('a wrapping label: clicking its text only focuses, clicking the trigger itself opens', async () => {
    const user = userEvent.setup();
    render(
      <label>
        <span data-testid="text">Fruit</span>
        <SelectFixture />
      </label>,
    );
    await user.click(screen.getByTestId('text'));
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveFocus();
    await user.click(trigger());
    expect(isOpen()).toBe(true);
  });
});
