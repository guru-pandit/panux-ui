import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { flush, item, native, SelectFixture, trigger } from './selectTestUtils';

function Form({ children, onSubmit }: { children: React.ReactNode; onSubmit?: (data: FormData) => void }) {
  return (
    <form
      data-testid="form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.(new FormData(event.currentTarget));
      }}
    >
      {children}
      <button type="submit" data-testid="submit">
        go
      </button>
      <button type="reset" data-testid="reset">
        reset
      </button>
    </form>
  );
}

const formData = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

describe('Select hidden native select', () => {
  it('is visually hidden, out of the tab order and aria-hidden', () => {
    render(<SelectFixture name="fruit" />);
    expect(native()).toHaveAttribute('aria-hidden', 'true');
    expect(native()).toHaveAttribute('tabindex', '-1');
    expect(native().style.position).toBe('absolute');
    expect(native().style.width).toBe('1px');
  });

  it('lists the empty option first, then every item after mount', () => {
    render(<SelectFixture name="fruit" />);
    expect([...native().options].map((option) => option.value)).toEqual([
      '',
      'apple',
      'apricot',
      'banana',
      'cherry',
      'date',
      'elderberry',
    ]);
    expect(native().options[1]?.textContent).toBe('Apple');
    // A disabled item is a disabled option (autofill cannot pick it) ...
    expect(native().options[4]?.disabled).toBe(true);
    expect(native().options[3]?.disabled).toBe(false);
  });

  it('keeps a disabled item enabled as an option while it is the value, so it still submits', () => {
    render(
      <Form>
        <SelectFixture name="fruit" defaultValue="cherry" />
      </Form>,
    );
    expect(native().options[4]?.disabled).toBe(false);
    expect(formData().get('fruit')).toBe('cherry');
  });

  it('rejects the value of a disabled item set on the hidden select (autofill or a script)', async () => {
    const onValueChange = vi.fn();
    render(<SelectFixture name="fruit" defaultValue="apple" onValueChange={onValueChange} />);
    expect(native().options[4]?.value).toBe('cherry');
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'cherry' } });
    });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
    // An enabled item still goes through.
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'banana' } });
    });
    expect(onValueChange).toHaveBeenCalledWith('banana');
  });

  it('keeps the current value as an option even when no item has it', () => {
    render(<SelectFixture name="fruit" defaultValue="mango" />);
    expect([...native().options].map((option) => option.value)).toContain('mango');
    expect(native().value).toBe('mango');
  });

  it('lists a duplicated value once', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <SelectFixture
        name="fruit"
        items={[
          { value: 'a', label: 'A' },
          { value: 'a', label: 'Again' },
        ]}
      />,
    );
    expect([...native().options].filter((option) => option.value === 'a')).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it('follows reordered and conditional items', () => {
    const { rerender } = render(<SelectFixture name="f" items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
    expect([...native().options].map((o) => o.value)).toEqual(['', 'a', 'b']);
    rerender(<SelectFixture name="f" items={[{ value: 'b', label: 'B' }, { value: 'c', label: 'C' }]} />);
    expect([...native().options].map((o) => o.value)).toEqual(['', 'b', 'c']);
  });

  it('redirects focus to the trigger', () => {
    render(<SelectFixture name="fruit" />);
    native().focus();
    expect(trigger()).toHaveFocus();
  });

  it('carries name, form, autocomplete and required', () => {
    render(
      <>
        <form id="outside" />
        <SelectFixture name="country" form="outside" autoComplete="country" required />
      </>,
    );
    expect(native()).toHaveAttribute('name', 'country');
    expect(native()).toHaveAttribute('form', 'outside');
    expect(native()).toHaveAttribute('autocomplete', 'country');
    expect(native()).toBeRequired();
    expect(native().form).toBe(document.getElementById('outside'));
  });
});

describe('Select FormData', () => {
  it('submits the empty string with nothing selected, then the chosen value', async () => {
    const user = userEvent.setup();
    render(
      <Form>
        <SelectFixture name="fruit" />
      </Form>,
    );
    expect(formData().get('fruit')).toBe('');
    await user.click(trigger());
    await user.click(item('banana'));
    expect(formData().get('fruit')).toBe('banana');
  });

  it('submits the default value from the start', () => {
    render(
      <Form>
        <SelectFixture name="fruit" defaultValue="date" />
      </Form>,
    );
    expect(formData().get('fruit')).toBe('date');
  });

  it('submits a controlled value', () => {
    render(
      <Form>
        <SelectFixture name="fruit" value="apricot" onValueChange={() => {}} />
      </Form>,
    );
    expect(formData().get('fruit')).toBe('apricot');
  });

  it('a read-only select still submits its value', () => {
    render(
      <Form>
        <SelectFixture name="fruit" readOnly defaultValue="apple" />
      </Form>,
    );
    expect(formData().get('fruit')).toBe('apple');
  });

  it('a disabled select does not submit', () => {
    render(
      <Form>
        <SelectFixture name="fruit" disabled defaultValue="apple" />
      </Form>,
    );
    expect(formData().has('fruit')).toBe(false);
  });

  it('a select with the form attribute submits with that outside form', async () => {
    render(
      <>
        <form id="outside" data-testid="form" />
        <SelectFixture name="fruit" form="outside" defaultValue="apple" />
      </>,
    );
    expect(formData().get('fruit')).toBe('apple');
  });

  it('a value that no item has still submits', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Form>
        <SelectFixture name="fruit" value="mango" onValueChange={() => {}} />
      </Form>,
    );
    expect(formData().get('fruit')).toBe('mango');
    vi.restoreAllMocks();
  });
});

describe('Select form reset', () => {
  it('an uncontrolled select returns to its default and does not call onValueChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Form>
        <SelectFixture name="fruit" defaultValue="apple" onValueChange={onValueChange} />
      </Form>,
    );
    await user.click(trigger());
    await user.click(item('date'));
    expect(screen.getByTestId('value')).toHaveTextContent('Date');
    onValueChange.mockClear();
    await user.click(screen.getByTestId('reset'));
    await flush();
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
    expect(native().value).toBe('apple');
    expect(formData().get('fruit')).toBe('apple');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('with no default, a reset empties it again (placeholder back)', async () => {
    const user = userEvent.setup();
    render(
      <Form>
        <SelectFixture name="fruit" />
      </Form>,
    );
    await user.click(trigger());
    await user.click(item('date'));
    await user.click(screen.getByTestId('reset'));
    await flush();
    expect(screen.getByTestId('value')).toHaveTextContent('Pick a fruit');
    expect(native().value).toBe('');
    expect(formData().get('fruit')).toBe('');
  });

  it('writes the value back to the native select even when the reset re-renders before the browser resets it', async () => {
    // In a browser the reset event's listener runs, React renders in the microtask that follows, and only then does the form's own reset algorithm put the native select back to its first option. The sync one task later must survive that re-render.
    const user = userEvent.setup();
    render(
      <Form>
        <SelectFixture name="fruit" defaultValue="apple" />
      </Form>,
    );
    await user.click(trigger());
    await user.click(item('date'));
    const form = screen.getByTestId('form');
    act(() => {
      form.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }));
    });
    native().value = '';
    await flush();
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
    expect(native().value).toBe('apple');
    expect(formData().get('fruit')).toBe('apple');
  });

  it('a controlled select is not reset, and the native select stays on the controlled value', async () => {
    const user = userEvent.setup();
    render(
      <Form>
        <SelectFixture name="fruit" value="banana" onValueChange={() => {}} />
      </Form>,
    );
    await user.click(screen.getByTestId('reset'));
    await flush();
    expect(native().value).toBe('banana');
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
  });
});

describe('Select required and validity', () => {
  it('the hidden select is the validity target: valueMissing while empty, valid once chosen', async () => {
    const user = userEvent.setup();
    render(
      <Form>
        <SelectFixture name="fruit" required />
      </Form>,
    );
    expect(native().validity.valueMissing).toBe(true);
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(false);
    await user.click(trigger());
    await user.click(item('banana'));
    expect(native().validity.valueMissing).toBe(false);
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(true);
  });

  it('a read-only required select does not block a submit', () => {
    render(
      <Form>
        <SelectFixture name="fruit" required readOnly />
      </Form>,
    );
    expect(native().validity.valueMissing).toBe(false);
  });

  it('setCustomValidity on the hidden select makes the form invalid', () => {
    render(
      <Form>
        <SelectFixture name="fruit" defaultValue="apple" />
      </Form>,
    );
    native().setCustomValidity('Nope');
    expect(native().validity.customError).toBe(true);
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(false);
  });
});

describe('Select autofill (a change on the hidden select)', () => {
  it('a value that names an item sets the value and calls onValueChange', async () => {
    const onValueChange = vi.fn();
    render(<SelectFixture name="fruit" onValueChange={onValueChange} />);
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'banana' } });
    });
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
    expect(native().value).toBe('banana');
  });

  it('a value no item has is dropped and the select goes back', async () => {
    const onValueChange = vi.fn();
    render(<SelectFixture name="fruit" defaultValue="apple" onValueChange={onValueChange} />);
    // jsdom refuses to select a value with no option, so add one the way a browser extension might.
    const stray = document.createElement('option');
    stray.value = 'stray';
    native().append(stray);
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'stray' } });
    });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
  });

  it('is ignored while read-only or disabled', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<SelectFixture name="fruit" readOnly onValueChange={onValueChange} />);
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'banana' } });
    });
    rerender(<SelectFixture name="fruit" disabled onValueChange={onValueChange} />);
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'banana' } });
    });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a controlled parent that refuses the autofilled value keeps the old one', async () => {
    render(<SelectFixture name="fruit" value="apple" onValueChange={() => {}} />);
    await act(async () => {
      fireEvent.change(native(), { target: { value: 'banana' } });
    });
    expect(native().value).toBe('apple');
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
  });
});
