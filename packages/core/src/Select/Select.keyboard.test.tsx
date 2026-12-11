import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectItem, SelectItemText } from './Select';
import { flush, highlightedValue, isOpen, native, SelectFixture, trigger, type FruitItem } from './selectTestUtils';

// Fruits: apple, apricot, banana, (cherry disabled), date, elderberry.
async function setup(props: Parameters<typeof SelectFixture>[0] = {}) {
  const user = userEvent.setup();
  const onValueChange = vi.fn();
  render(<SelectFixture onValueChange={onValueChange} {...props} />);
  trigger().focus();
  return { user, onValueChange };
}

const MANY: FruitItem[] = Array.from({ length: 25 }, (_, i) => ({
  value: `v${i}`,
  label: `Item ${String(i).padStart(2, '0')}`,
}));

describe('Select keyboard: closed (focus on the trigger)', () => {
  it('Enter opens with the first enabled item highlighted when nothing is selected', async () => {
    const { user } = await setup();
    await user.keyboard('{Enter}');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('apple');
  });

  it('Space opens with the selected item highlighted', async () => {
    const { user } = await setup({ defaultValue: 'date' });
    await user.keyboard(' ');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('date');
  });

  it('Space does not click-toggle the list again on keyup', async () => {
    const { user } = await setup();
    await user.keyboard(' ');
    await flush();
    expect(isOpen()).toBe(true);
  });

  it('ArrowDown opens on the selected item, else the first', async () => {
    const { user } = await setup();
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('apple');
    await user.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
  });

  it('ArrowDown opens on the selected item', async () => {
    const { user } = await setup({ defaultValue: 'banana' });
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('banana');
  });

  it('Alt+ArrowDown opens like ArrowDown', async () => {
    const { user } = await setup({ defaultValue: 'banana' });
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('banana');
  });

  it('ArrowUp opens on the selected item, else the last enabled item', async () => {
    const { user } = await setup();
    await user.keyboard('{ArrowUp}');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('elderberry');
  });

  it('ArrowUp opens on the selected item when there is one', async () => {
    const { user } = await setup({ defaultValue: 'apricot' });
    await user.keyboard('{ArrowUp}');
    expect(highlightedValue()).toBe('apricot');
  });

  it('Alt+ArrowUp does nothing while closed', async () => {
    const { user } = await setup();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(isOpen()).toBe(false);
  });

  it('Home and End open on the first and last enabled item', async () => {
    const { user } = await setup();
    await user.keyboard('{Home}');
    expect(highlightedValue()).toBe('apple');
    await user.keyboard('{Escape}{End}');
    expect(highlightedValue()).toBe('elderberry');
  });

  it('PageUp, PageDown, Escape and Tab do nothing while closed', async () => {
    const { user } = await setup();
    await user.keyboard('{PageDown}{PageUp}{Escape}');
    expect(isOpen()).toBe(false);
    await user.tab();
    expect(isOpen()).toBe(false);
  });

  it('a printable character opens and highlights the match', async () => {
    const { user } = await setup();
    await user.keyboard('d');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('date');
  });

  it('a printable character with no match opens on the default item', async () => {
    const { user } = await setup();
    await user.keyboard('z');
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('apple');
  });

  it('Ctrl and Meta chords do nothing', async () => {
    const { user } = await setup();
    await user.keyboard('{Control>}d{/Control}{Meta>}e{/Meta}');
    expect(isOpen()).toBe(false);
  });

  it('a disabled select ignores every key', async () => {
    render(<SelectFixture disabled />);
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(isOpen()).toBe(false);
  });

  it('handled keys call preventDefault; unhandled ones do not', async () => {
    render(<SelectFixture />);
    expect(fireEvent.keyDown(trigger(), { key: 'ArrowDown' })).toBe(false);
    fireEvent.keyDown(trigger(), { key: 'Escape' });
    expect(fireEvent.keyDown(trigger(), { key: 'F5' })).toBe(true);
  });
});

describe('Select keyboard: open', () => {
  it('ArrowDown moves to the next enabled item, skipping disabled, and stops at the end (no wrap)', async () => {
    const { user } = await setup({ defaultValue: 'banana' });
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('banana');
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('date'); // cherry is disabled
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('elderberry');
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('elderberry');
  });

  it('ArrowUp moves to the previous enabled item, skipping disabled, and stops at the start', async () => {
    const { user } = await setup({ defaultValue: 'date' });
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowUp}');
    expect(highlightedValue()).toBe('banana');
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(highlightedValue()).toBe('apple');
  });

  it('Alt+ArrowDown moves like ArrowDown', async () => {
    const { user } = await setup();
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(highlightedValue()).toBe('apricot');
  });

  it('Home and End jump to the first and last enabled item', async () => {
    const { user } = await setup({ defaultValue: 'banana' });
    await user.keyboard('{ArrowDown}{End}');
    expect(highlightedValue()).toBe('elderberry');
    await user.keyboard('{Home}');
    expect(highlightedValue()).toBe('apple');
  });

  it('PageDown and PageUp move 10 enabled items, or to the end', async () => {
    const { user } = await setup({ items: MANY, defaultValue: 'v0' });
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{PageDown}');
    expect(highlightedValue()).toBe('v10');
    await user.keyboard('{PageDown}');
    expect(highlightedValue()).toBe('v20');
    await user.keyboard('{PageDown}');
    expect(highlightedValue()).toBe('v24');
    await user.keyboard('{PageUp}');
    expect(highlightedValue()).toBe('v14');
    await user.keyboard('{PageUp}{PageUp}');
    expect(highlightedValue()).toBe('v0');
  });

  it('PageDown does not count disabled items', async () => {
    const items = MANY.map((item, index) => ({ ...item, disabled: index > 0 && index < 4 }));
    const { user } = await setup({ items, defaultValue: 'v0' });
    await user.keyboard('{ArrowDown}{PageDown}');
    // 10 enabled steps from v0 skip the 3 disabled ones: v4 is step 1, so step 10 is v13.
    expect(highlightedValue()).toBe('v13');
  });

  it('Enter selects the highlighted item and closes; focus stays', async () => {
    const { user, onValueChange } = await setup();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('apricot');
    expect(isOpen()).toBe(false);
    expect(trigger()).toHaveFocus();
    expect(native().value).toBe('apricot');
  });

  it('Space selects the highlighted item and closes when no search is under way', async () => {
    const { user, onValueChange } = await setup();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenCalledWith('apricot');
    expect(isOpen()).toBe(false);
  });

  it('Alt+ArrowUp selects the highlighted item and closes', async () => {
    const { user, onValueChange } = await setup();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(onValueChange).toHaveBeenCalledWith('apricot');
    expect(isOpen()).toBe(false);
  });

  it('Escape closes without changing the value', async () => {
    const { user, onValueChange } = await setup({ defaultValue: 'apple' });
    await user.keyboard('{ArrowDown}{ArrowDown}{Escape}');
    expect(isOpen()).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
  });

  it('Tab closes WITHOUT committing the highlighted item, and focus moves on', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <SelectFixture onValueChange={onValueChange} name="f" />
        <button data-testid="next">next</button>
      </>,
    );
    trigger().focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(highlightedValue()).toBe('apricot');
    await user.tab();
    expect(isOpen()).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(native().value).toBe('');
    expect(screen.getByTestId('next')).toHaveFocus();
  });

  it('Shift+Tab closes without committing as well', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <button data-testid="prev">prev</button>
        <SelectFixture onValueChange={onValueChange} />
      </>,
    );
    trigger().focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.tab({ shift: true });
    expect(isOpen()).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('prev')).toHaveFocus();
  });

  it('Enter with nothing highlighted (every item disabled) closes without a value', async () => {
    const { user, onValueChange } = await setup({ items: [{ value: 'a', label: 'A', disabled: true }] });
    await user.keyboard('{Enter}');
    expect(isOpen()).toBe(true);
    await user.keyboard('{Enter}');
    expect(isOpen()).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('arrow keys are the same in a right-to-left page (the list is vertical)', async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl">
        <SelectFixture />
      </div>,
    );
    trigger().focus();
    await user.keyboard('{ArrowDown}{ArrowRight}{ArrowLeft}');
    expect(highlightedValue()).toBe('apple');
    await user.keyboard('{ArrowDown}');
    expect(highlightedValue()).toBe('apricot');
  });

  it('an IME composition key is ignored', async () => {
    render(<SelectFixture />);
    fireEvent.keyDown(trigger(), { key: 'ArrowDown', keyCode: 229 });
    expect(isOpen()).toBe(false);
    fireEvent.keyDown(trigger(), { key: 'Process', isComposing: true });
    expect(isOpen()).toBe(false);
  });

  it('a consumer onKeyDown that prevents default stops the select handling', async () => {
    render(<SelectFixture triggerProps={{ onKeyDown: (event) => event.preventDefault() }} />);
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(isOpen()).toBe(false);
  });
});

describe('Select keyboard: items added later', () => {
  it('items that mount after the list is already open join keyboard navigation', async () => {
    const { rerender } = render(<SelectFixture items={[{ value: 'a', label: 'A' }]} defaultOpen />);
    await flush();
    rerender(
      <SelectFixture
        defaultOpen
        itemsNode={
          <>
            <SelectItem value="a" data-testid="item-a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
            <SelectItem value="b" data-testid="item-b">
              <SelectItemText>B</SelectItemText>
            </SelectItem>
          </>
        }
      />,
    );
    await flush();
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(highlightedValue()).toBe('b');
  });
});
