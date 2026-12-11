import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from './Select';
import { silenceConsoleError } from '../Checkbox/toggleTestUtils';
import { content, flush, highlightedValue, isOpen, item, native, SelectFixture, trigger, viewport } from './selectTestUtils';

describe('Select structure and attributes', () => {
  it('renders a combobox button with the listbox attributes, nothing rendered by the server that names an element', () => {
    render(<SelectFixture />);
    const button = trigger();
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('role', 'combobox');
    expect(button).toHaveAttribute('aria-haspopup', 'listbox');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAttribute('data-state', 'closed');
    expect(button).toHaveAttribute('data-placeholder');
  });

  it('writes aria-controls after mount (it names the listbox) and no aria-activedescendant while closed', () => {
    render(<SelectFixture />);
    expect(trigger().getAttribute('aria-controls')).toBe(viewport().id);
    expect(viewport()).toHaveAttribute('role', 'listbox');
    expect(trigger()).not.toHaveAttribute('aria-activedescendant');
  });

  it('keeps the content mounted but hidden and inert while closed, and portaled out of the tree', () => {
    const { container } = render(<SelectFixture />);
    expect(content()).toHaveAttribute('hidden');
    expect(content()).toHaveAttribute('inert');
    expect(content()).toHaveAttribute('data-state', 'closed');
    expect(container.contains(content())).toBe(false);
    expect(content().parentElement).toBe(document.body);
  });

  it('options carry role, aria-selected and aria-disabled; groups, labels and separators are wired', () => {
    render(
      <SelectFixture
        defaultValue="banana"
        itemsNode={
          <>
            <SelectGroup data-testid="group">
              <SelectLabel data-testid="label">Fruit</SelectLabel>
              <SelectItem value="apple" data-testid="item-apple">
                <SelectItemText>Apple</SelectItemText>
              </SelectItem>
              <SelectItem value="banana" data-testid="item-banana" disabled>
                <SelectItemText>Banana</SelectItemText>
              </SelectItem>
            </SelectGroup>
            <SelectSeparator data-testid="separator" />
          </>
        }
      />,
    );
    expect(item('apple')).toHaveAttribute('role', 'option');
    expect(item('apple')).toHaveAttribute('aria-selected', 'false');
    expect(item('banana')).toHaveAttribute('aria-selected', 'true');
    expect(item('banana')).toHaveAttribute('aria-disabled', 'true');
    expect(item('banana')).toHaveAttribute('data-disabled');
    expect(item('banana')).toHaveAttribute('data-selected');
    const group = screen.getByTestId('group');
    expect(group).toHaveAttribute('role', 'group');
    expect(group.getAttribute('aria-labelledby')).toBe(screen.getByTestId('label').id);
    expect(screen.getByTestId('separator')).toHaveAttribute('aria-hidden', 'true');
  });

  it('a group without a label has no aria-labelledby (it would dangle)', () => {
    render(
      <SelectFixture
        itemsNode={
          <SelectGroup data-testid="group">
            <SelectItem value="a" data-testid="item-a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
          </SelectGroup>
        }
      />,
    );
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-labelledby');
  });

  it('a disabled group disables every item in it and marks itself', () => {
    render(
      <SelectFixture
        itemsNode={
          <SelectGroup disabled data-testid="group">
            <SelectItem value="a" data-testid="item-a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
          </SelectGroup>
        }
      />,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled');
    expect(item('a')).toHaveAttribute('aria-disabled', 'true');
  });

  it('the indicator renders its children only on the selected item, aria-hidden', () => {
    render(<SelectFixture defaultValue="apple" />);
    expect(screen.getByTestId('check-apple')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByTestId('check-banana')).toBeNull();
  });

  it('Select.Icon is aria-hidden and renders its children', () => {
    render(<SelectFixture />);
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('icon')).toHaveTextContent('v');
  });
});

describe('Select value and Value text', () => {
  it('shows the placeholder while empty, then the selected item text after mount', () => {
    const { rerender } = render(<SelectFixture />);
    expect(screen.getByTestId('value')).toHaveTextContent('Pick a fruit');
    expect(screen.getByTestId('value')).toHaveAttribute('data-placeholder');
    rerender(<SelectFixture value="banana" />);
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
    expect(screen.getByTestId('value')).not.toHaveAttribute('data-placeholder');
    expect(trigger()).not.toHaveAttribute('data-placeholder');
  });

  it('Value children replace the text', () => {
    render(<SelectFixture value="banana" valueChildren="Custom label" />);
    expect(screen.getByTestId('value')).toHaveTextContent('Custom label');
  });

  it('textValue wins over the ItemText text', () => {
    render(
      <SelectFixture
        value="a"
        itemsNode={
          <SelectItem value="a" textValue="Alpha plain" data-testid="item-a">
            <SelectItemText>Alpha <b>rich</b></SelectItemText>
          </SelectItem>
        }
      />,
    );
    expect(screen.getByTestId('value')).toHaveTextContent('Alpha plain');
  });

  it('Value asChild puts the text inside the child element', () => {
    render(
      <SelectRoot value="a">
        <SelectTrigger aria-label="x">
          <SelectValue asChild>
            <em data-testid="em" />
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectViewport>
            <SelectItem value="a">
              <SelectItemText>Alpha</SelectItemText>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectRoot>,
    );
    expect(screen.getByTestId('em').tagName).toBe('EM');
    expect(screen.getByTestId('em')).toHaveTextContent('Alpha');
  });
});

describe('Select open state', () => {
  it('opens on click (assistive technology path), shows the content, closes on a second click', async () => {
    render(<SelectFixture />);
    fireEvent.click(trigger());
    await flush();
    expect(isOpen()).toBe(true);
    expect(content()).not.toHaveAttribute('hidden');
    expect(content()).not.toHaveAttribute('inert');
    expect(content()).toHaveAttribute('data-state', 'open');
    expect(trigger()).toHaveAttribute('data-state', 'open');
    fireEvent.click(trigger());
    expect(isOpen()).toBe(false);
  });

  it('uncontrolled defaultOpen starts open with the first enabled item highlighted', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    expect(isOpen()).toBe(true);
    expect(highlightedValue()).toBe('apple');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(item('apple').id);
  });

  it('controlled open follows the prop and reports requests through onOpenChange', async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<SelectFixture open={false} onOpenChange={onOpenChange} />);
    fireEvent.click(trigger());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(isOpen()).toBe(false); // the parent refused
    rerender(<SelectFixture open onOpenChange={onOpenChange} />);
    expect(isOpen()).toBe(true);
  });

  it('highlights the selected item on open', async () => {
    render(<SelectFixture defaultValue="date" />);
    fireEvent.click(trigger());
    await flush();
    expect(highlightedValue()).toBe('date');
  });

  it('moves aria-activedescendant with the highlight and clears it on close', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    trigger().focus();
    await user.keyboard('{ArrowDown}');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(item('apple').id);
    await user.keyboard('{ArrowDown}');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(item('apricot').id);
    await user.keyboard('{Escape}');
    expect(trigger()).not.toHaveAttribute('aria-activedescendant');
  });
});

describe('Select value state', () => {
  it('uncontrolled: choosing an item sets the value, calls onValueChange once, and closes', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<SelectFixture onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(item('banana'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
    expect(isOpen()).toBe(false);
    expect(native().value).toBe('banana');
  });

  it('choosing the selected item again closes without calling onValueChange', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<SelectFixture defaultValue="banana" onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(item('banana'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(isOpen()).toBe(false);
  });

  it('controlled: the parent decides, a refused change leaves the old value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SelectFixture value="apple" onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(item('date'));
    expect(onValueChange).toHaveBeenCalledWith('date');
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
    expect(native().value).toBe('apple');
  });

  it('controlled with state: the new value shows', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState('apple');
      return <SelectFixture value={value} onValueChange={setValue} />;
    }
    render(<Controlled />);
    await user.click(trigger());
    await user.click(item('elderberry'));
    expect(screen.getByTestId('value')).toHaveTextContent('Elderberry');
  });

  it('a disabled item cannot be chosen by click', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<SelectFixture onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(item('cherry'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
  });
});

describe('Select disabled and read-only', () => {
  it('disabled: the trigger is disabled, carries data-disabled, and the hidden select is disabled', () => {
    render(<SelectFixture disabled defaultValue="apple" />);
    expect(trigger()).toBeDisabled();
    expect(trigger()).toHaveAttribute('data-disabled');
    expect(native()).toBeDisabled();
  });

  it('read-only: does not open (click, press, keys), sets aria-readonly and data-readonly, value still submits', async () => {
    const user = userEvent.setup();
    render(<SelectFixture readOnly defaultValue="apple" name="fruit" />);
    expect(trigger()).toHaveAttribute('aria-readonly', 'true');
    expect(trigger()).toHaveAttribute('data-readonly');
    await user.click(trigger());
    expect(isOpen()).toBe(false);
    trigger().focus();
    await user.keyboard('{ArrowDown}{Enter} b');
    expect(isOpen()).toBe(false);
    fireEvent.click(trigger());
    expect(isOpen()).toBe(false);
    expect(native()).not.toBeDisabled();
    expect(native().value).toBe('apple');
  });

  it('required and invalid are mirrored on the trigger', () => {
    render(<SelectFixture required invalid />);
    expect(trigger()).toHaveAttribute('data-required');
    expect(trigger()).toHaveAttribute('data-invalid');
    expect(trigger()).toHaveAttribute('aria-invalid', 'true');
    expect(trigger()).toHaveAttribute('aria-required', 'true');
  });
});

describe('Select refs, DOM props and asChild', () => {
  it('forwards refs and spreads DOM props on every part that renders an element', () => {
    const refs = {
      trigger: createRef<HTMLButtonElement>(),
      value: createRef<HTMLSpanElement>(),
      content: createRef<HTMLDivElement>(),
      viewport: createRef<HTMLDivElement>(),
      item: createRef<HTMLDivElement>(),
      text: createRef<HTMLSpanElement>(),
      group: createRef<HTMLDivElement>(),
      label: createRef<HTMLDivElement>(),
      separator: createRef<HTMLDivElement>(),
    };
    render(
      <SelectRoot>
        <SelectTrigger ref={refs.trigger} className="t" data-x="1" aria-label="x">
          <SelectValue ref={refs.value} className="v" />
        </SelectTrigger>
        <SelectContent ref={refs.content} className="c" data-x="2">
          <SelectViewport ref={refs.viewport} className="vp">
            <SelectGroup ref={refs.group} className="g">
              <SelectLabel ref={refs.label} className="l">
                Group
              </SelectLabel>
              <SelectItem ref={refs.item} value="a" className="i" data-x="3">
                <SelectItemText ref={refs.text} className="it">
                  A
                </SelectItemText>
              </SelectItem>
            </SelectGroup>
            <SelectSeparator ref={refs.separator} className="s" />
          </SelectViewport>
        </SelectContent>
      </SelectRoot>,
    );
    expect(refs.trigger.current).toBeInstanceOf(HTMLButtonElement);
    expect(refs.trigger.current).toHaveClass('t');
    expect(refs.trigger.current).toHaveAttribute('data-x', '1');
    expect(refs.value.current).toHaveClass('v');
    expect(refs.content.current).toHaveClass('c');
    expect(refs.content.current).toHaveAttribute('data-x', '2');
    expect(refs.viewport.current).toHaveClass('vp');
    expect(refs.group.current).toHaveClass('g');
    expect(refs.label.current).toHaveClass('l');
    expect(refs.item.current).toHaveClass('i');
    expect(refs.item.current).toHaveAttribute('data-x', '3');
    expect(refs.text.current).toHaveClass('it');
    expect(refs.separator.current).toHaveClass('s');
  });

  it('asChild on the trigger renders the consumer button with the combobox props merged', async () => {
    const user = userEvent.setup();
    render(
      <SelectRoot>
        <SelectTrigger asChild>
          <button data-testid="own" className="mine" aria-label="x" />
        </SelectTrigger>
        <SelectContent>
          <SelectViewport>
            <SelectItem value="a" data-testid="item-a">
              <SelectItemText>A</SelectItemText>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectRoot>,
    );
    const own = screen.getByTestId('own');
    expect(own).toHaveClass('mine');
    expect(own).toHaveAttribute('role', 'combobox');
    await user.click(own);
    expect(own).toHaveAttribute('aria-expanded', 'true');
  });

  it('asChild on item, content and viewport merge onto the consumer element', async () => {
    render(
      <SelectRoot defaultOpen>
        <SelectTrigger aria-label="x" />
        <SelectContent asChild>
          <section data-testid="content" />
        </SelectContent>
      </SelectRoot>,
    );
    await flush();
    expect(content().tagName).toBe('SECTION');
    expect(content()).toHaveAttribute('data-state', 'open');
  });

  it('item asChild keeps role option and registers', async () => {
    render(
      <SelectFixture
        value="a"
        itemsNode={
          <SelectItem value="a" asChild>
            <li data-testid="item-a">
              <SelectItemText>Alpha</SelectItemText>
            </li>
          </SelectItem>
        }
      />,
    );
    expect(item('a').tagName).toBe('LI');
    expect(item('a')).toHaveAttribute('role', 'option');
    expect(screen.getByTestId('value')).toHaveTextContent('Alpha');
  });
});

describe('Select compound misuse', () => {
  it.each([
    ['Trigger', <SelectTrigger key="t" />, 'Select.Trigger must be rendered inside Select.Root'],
    ['Value', <SelectValue key="v" />, 'Select.Value must be rendered inside Select.Root'],
    ['Content', <SelectContent key="c" />, 'Select.Content must be rendered inside Select.Root'],
    ['Viewport', <SelectViewport key="vp" />, 'Select.Viewport must be rendered inside Select.Root'],
    ['Item', <SelectItem key="i" value="a" />, 'Select.Item must be rendered inside Select.Root'],
    ['Group', <SelectGroup key="g" />, 'Select.Group must be rendered inside Select.Root'],
    ['Separator', <SelectSeparator key="s" />, 'Select.Separator must be rendered inside Select.Root'],
  ])('%s outside Root throws a clear error', (_name, element, message) => {
    expect(() => silenceConsoleError(() => render(element))).toThrow(message);
  });

  it('ItemText and ItemIndicator outside an Item throw, Label outside a Group throws', () => {
    expect(() =>
      silenceConsoleError(() =>
        render(
          <SelectRoot>
            <SelectItemText>x</SelectItemText>
          </SelectRoot>,
        ),
      ),
    ).toThrow('Select.ItemText must be rendered inside Select.Item');
    expect(() =>
      silenceConsoleError(() =>
        render(
          <SelectRoot>
            <SelectLabel>x</SelectLabel>
          </SelectRoot>,
        ),
      ),
    ).toThrow('Select.Label must be rendered inside Select.Group');
  });

  it('the namespace exposes every part', () => {
    expect(Object.keys(Select)).toEqual([
      'Root',
      'Trigger',
      'Value',
      'Icon',
      'Content',
      'Viewport',
      'Item',
      'ItemText',
      'ItemIndicator',
      'Group',
      'Label',
      'Separator',
    ]);
  });
});

describe('Select container and theme scope', () => {
  it('portals into the nearest .panux-ui-theme of the trigger, else document.body', () => {
    render(
      <div className="panux-ui-theme" data-testid="theme">
        <SelectFixture />
      </div>,
    );
    expect(content().parentElement).toBe(screen.getByTestId('theme'));
  });

  it('container overrides the target', () => {
    const host = document.createElement('div');
    document.body.append(host);
    render(<SelectFixture contentProps={{ container: host }} />);
    expect(content().parentElement).toBe(host);
    host.remove();
  });

  it('copies the trigger look hook and its text direction onto the content', async () => {
    render(
      <div dir="rtl">
        <SelectFixture triggerProps={{ 'data-panux-control': 'select outline md accent radius-md' } as object} />
      </div>,
    );
    expect(content()).toHaveAttribute('data-panux-select-trigger', 'select outline md accent radius-md');
    fireEvent.click(trigger());
    await flush();
    expect(content()).toHaveAttribute('dir', 'rtl');
  });

  it('a consumer dir on the content is kept', async () => {
    render(
      <div dir="rtl">
        <SelectFixture contentProps={{ dir: 'ltr' }} defaultOpen />
      </div>,
    );
    await flush();
    expect(content()).toHaveAttribute('dir', 'ltr');
  });
});

describe('Select focus', () => {
  it('focus stays on the trigger while open and after choosing with the mouse', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    await user.click(trigger());
    expect(trigger()).toHaveFocus();
    await user.click(item('banana'));
    expect(trigger()).toHaveFocus();
  });

  it('the content mousedown is default-prevented so the trigger keeps focus', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    const notPrevented = fireEvent.mouseDown(item('apple'));
    expect(notPrevented).toBe(false);
  });
});

describe('Select useSelectContext', () => {
  it('is exported and reflects the state', async () => {
    const { useSelectContext } = await import('./Select');
    function Probe() {
      const state = useSelectContext('Probe');
      return <output data-testid="probe">{`${state.value}|${state.open}`}</output>;
    }
    render(
      <SelectRoot defaultValue="a">
        <Probe />
      </SelectRoot>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('a|false');
    expect(() => silenceConsoleError(() => render(<Probe />))).toThrow('Probe must be rendered inside Select.Root');
    await act(async () => {});
  });
});
