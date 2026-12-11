import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SelectGroup, SelectItem, SelectItemText, SelectLabel, SelectSeparator } from './Select';
import { flush, highlightedValue, native, SelectFixture, trigger } from './selectTestUtils';

function Row({ value, label = value.toUpperCase(), disabled }: { value: string; label?: string; disabled?: boolean }) {
  return (
    <SelectItem value={value} disabled={disabled} data-testid={`item-${value}`}>
      <SelectItemText>{label}</SelectItemText>
    </SelectItem>
  );
}

function keys(order: string[]) {
  return order.map((value) => <Row key={value} value={value} />);
}

async function walk(count: number): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < count; i++) {
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    seen.push(highlightedValue() ?? '');
  }
  return seen;
}

describe('Select collection: document order', () => {
  it('keyboard order follows the DOM, and a reorder re-sorts it', async () => {
    const { rerender } = render(<SelectFixture itemsNode={keys(['a', 'b', 'c'])} />);
    expect(await walk(3)).toEqual(['a', 'b', 'c']);
    fireEvent.keyDown(trigger(), { key: 'Escape' });
    rerender(<SelectFixture itemsNode={keys(['c', 'a', 'b'])} />);
    await flush();
    expect(await walk(3)).toEqual(['c', 'a', 'b']);
  });

  it('the hidden select lists the new order', async () => {
    const { rerender } = render(<SelectFixture name="f" itemsNode={keys(['a', 'b', 'c'])} />);
    rerender(<SelectFixture name="f" itemsNode={keys(['c', 'b', 'a'])} />);
    await flush();
    expect([...native().options].map((option) => option.value)).toEqual(['', 'c', 'b', 'a']);
  });

  it('a conditional item shows up in its DOM position, and leaves when removed', async () => {
    function Conditional() {
      const [show, setShow] = useState(false);
      return (
        <>
          <button data-testid="toggle" onClick={() => setShow((value) => !value)} />
          <SelectFixture
            itemsNode={
              <>
                <Row value="a" />
                {show ? <Row value="b" /> : null}
                <Row value="c" />
              </>
            }
          />
        </>
      );
    }
    render(<Conditional />);
    expect(await walk(2)).toEqual(['a', 'c']);
    fireEvent.keyDown(trigger(), { key: 'Escape' });
    fireEvent.click(screen.getByTestId('toggle'));
    await flush();
    expect(await walk(3)).toEqual(['a', 'b', 'c']);
    fireEvent.keyDown(trigger(), { key: 'Escape' });
    fireEvent.click(screen.getByTestId('toggle'));
    await flush();
    expect(await walk(3)).toEqual(['a', 'c', 'c']);
  });

  it('items across several groups keep one document order, separators and labels are skipped', async () => {
    render(
      <SelectFixture
        itemsNode={
          <>
            <SelectGroup>
              <SelectLabel>One</SelectLabel>
              <Row value="a" />
              <Row value="b" />
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Two</SelectLabel>
              <Row value="c" />
            </SelectGroup>
          </>
        }
      />,
    );
    expect(await walk(4)).toEqual(['a', 'b', 'c', 'c']);
  });
});

describe('Select collection: disabled items and groups', () => {
  it('keyboard navigation skips disabled items in both directions', async () => {
    render(
      <SelectFixture
        itemsNode={
          <>
            <Row value="a" />
            <Row value="b" disabled />
            <Row value="c" disabled />
            <Row value="d" />
          </>
        }
      />,
    );
    expect(await walk(2)).toEqual(['a', 'd']);
    fireEvent.keyDown(trigger(), { key: 'ArrowUp' });
    expect(highlightedValue()).toBe('a');
  });

  it('a disabled group is skipped as a whole; the items after it still work', async () => {
    render(
      <SelectFixture
        itemsNode={
          <>
            <Row value="a" />
            <SelectGroup disabled>
              <SelectLabel>Off</SelectLabel>
              <Row value="b" />
              <Row value="c" />
            </SelectGroup>
            <Row value="d" />
          </>
        }
      />,
    );
    expect(await walk(2)).toEqual(['a', 'd']);
  });

  it('a group disabled later takes its highlighted item off the list', async () => {
    function Toggle() {
      const [off, setOff] = useState(false);
      return (
        <>
          <button data-testid="off" onClick={() => setOff(true)} />
          <SelectFixture
            itemsNode={
              <>
                <Row value="a" />
                <SelectGroup disabled={off}>
                  <Row value="b" />
                </SelectGroup>
              </>
            }
          />
        </>
      );
    }
    render(<Toggle />);
    expect(await walk(2)).toEqual(['a', 'b']);
    fireEvent.click(screen.getByTestId('off'));
    await flush();
    // The highlight moves off the now disabled item.
    expect(highlightedValue()).toBe('a');
  });

  it('typeahead and Home/End ignore disabled items', async () => {
    render(
      <SelectFixture
        itemsNode={
          <>
            <Row value="x1" label="Xa" disabled />
            <Row value="x2" label="Xb" />
            <Row value="z" label="Z" disabled />
          </>
        }
      />,
    );
    fireEvent.keyDown(trigger(), { key: 'x' });
    expect(highlightedValue()).toBe('x2');
    fireEvent.keyDown(trigger(), { key: 'Home' });
    expect(highlightedValue()).toBe('x2');
    fireEvent.keyDown(trigger(), { key: 'End' });
    expect(highlightedValue()).toBe('x2');
  });
});

describe('Select collection: values and text stay in sync', () => {
  it('the Value text follows a changed item label', async () => {
    const { rerender } = render(<SelectFixture value="a" itemsNode={<Row value="a" label="Alpha" />} />);
    expect(screen.getByTestId('value')).toHaveTextContent('Alpha');
    rerender(<SelectFixture value="a" itemsNode={<Row value="a" label="Alpha two" />} />);
    await flush();
    expect(screen.getByTestId('value')).toHaveTextContent('Alpha two');
  });

  it('removing the selected item keeps the value (and the form value) but shows no text', async () => {
    const { rerender } = render(<SelectFixture name="f" value="a" itemsNode={keys(['a', 'b'])} />);
    expect(screen.getByTestId('value')).toHaveTextContent('A');
    rerender(<SelectFixture name="f" value="a" itemsNode={keys(['b'])} />);
    await flush();
    expect(native().value).toBe('a');
    expect(screen.getByTestId('value').textContent).toBe('');
  });

  it('an item that changes its value is registered under the new one', async () => {
    const { rerender } = render(<SelectFixture itemsNode={<Row value="a" label="One" />} />);
    rerender(<SelectFixture itemsNode={<Row value="b" label="One" />} />);
    await flush();
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(highlightedValue()).toBe('b');
  });

  it('a highlighted item that unmounts moves the highlight to the selected or first item', async () => {
    const { rerender } = render(<SelectFixture itemsNode={keys(['a', 'b', 'c'])} />);
    await walk(3);
    expect(highlightedValue()).toBe('c');
    rerender(<SelectFixture itemsNode={keys(['a', 'b'])} />);
    await flush();
    expect(highlightedValue()).toBe('a');
  });

  it('an item without ItemText uses its own text', async () => {
    render(
      <SelectFixture
        value="a"
        itemsNode={
          <SelectItem value="a" data-testid="item-a">
            Plain text
          </SelectItem>
        }
      />,
    );
    expect(screen.getByTestId('value')).toHaveTextContent('Plain text');
  });

  it('whitespace in item text is collapsed', async () => {
    render(
      <SelectFixture
        value="a"
        itemsNode={
          <SelectItem value="a" data-testid="item-a">
            <SelectItemText>{'  Two\n   words '}</SelectItemText>
          </SelectItem>
        }
      />,
    );
    expect(screen.getByTestId('value')).toHaveTextContent('Two words');
  });

  it('unmounting every item empties the list; opening and pressing keys is harmless', async () => {
    render(<SelectFixture itemsNode={null} />);
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.setup().click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
  });
});
