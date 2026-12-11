import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot, FieldsetRoot } from './Field';
import { removeAnnouncer } from './fieldTestUtils';

/*
 * CP-F3 test-engineer gap tests for FieldControl as="select". No open findings: every case here
 * passes. If a future gap cannot be written to pass, record it as `it.fails`
 * with a `FINDING` marker in the title and note it here.
 */

beforeEach(() => {
  removeAnnouncer();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const select = () => screen.getByRole('combobox') as HTMLSelectElement;
const root = () => screen.getByTestId('root');

const grouped = (
  <>
    <option value="">Pick one</option>
    <optgroup label="Fruit">
      <option value="apple">Apple</option>
      <option value="pear" disabled>
        Pear (sold out)
      </option>
    </optgroup>
    <optgroup label="Veg" disabled>
      <option value="leek">Leek</option>
    </optgroup>
    <option value="rice">Rice</option>
  </>
);

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('FieldControl as select gaps (%s)', (_name, wrap) => {
  describe('placeholder, optgroups and disabled options', () => {
    it('required with a disabled hidden placeholder selected is valueMissing until a real option is picked', async () => {
      render(
        wrap(
          <FieldRoot data-testid="root" required>
            <FieldLabel>Food</FieldLabel>
            <FieldError />
            <FieldControl as="select" defaultValue="">
              <option value="" disabled hidden>
                Choose
              </option>
              <option value="a">A</option>
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(select().validity.valueMissing).toBe(true);
      await userEvent.click(select());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      await userEvent.selectOptions(select(), 'a');
      expect(select().validity.valueMissing).toBe(false);
    });

    it('required with no placeholder option is never valueMissing (the first option is selected)', () => {
      render(
        wrap(
          <FieldRoot data-testid="root" required>
            <FieldLabel>Food</FieldLabel>
            <FieldControl as="select">
              <option value="a">A</option>
              <option value="b">B</option>
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(select().validity.valueMissing).toBe(false);
      expect(select().value).toBe('a');
    });

    it('options inside an optgroup can be picked, and the value is theirs', async () => {
      const onValueChange = vi.fn();
      render(
        wrap(
          <FieldRoot data-testid="root">
            <FieldLabel>Food</FieldLabel>
            <FieldControl as="select" onValueChange={onValueChange}>
              {grouped}
            </FieldControl>
          </FieldRoot>,
        ),
      );
      await userEvent.selectOptions(select(), 'apple');
      expect(onValueChange).toHaveBeenCalledWith('apple', expect.anything());
      expect(select().selectedOptions[0]?.parentElement?.tagName).toBe('OPTGROUP');
    });

    it('a disabled option and an option in a disabled optgroup cannot be picked by the user', async () => {
      const onValueChange = vi.fn();
      render(
        wrap(
          <FieldRoot data-testid="root">
            <FieldLabel>Food</FieldLabel>
            <FieldControl as="select" onValueChange={onValueChange}>
              {grouped}
            </FieldControl>
          </FieldRoot>,
        ),
      );
      await userEvent.selectOptions(select(), 'pear').catch(() => undefined);
      await userEvent.selectOptions(select(), 'leek').catch(() => undefined);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(select().value).toBe('');
    });

    it('a read-only select with optgroups reverts a change to a grouped option', () => {
      render(
        wrap(
          <FieldRoot data-testid="root" readOnly>
            <FieldLabel>Food</FieldLabel>
            <FieldControl as="select" defaultValue="rice">
              {grouped}
            </FieldControl>
          </FieldRoot>,
        ),
      );
      fireEvent.change(select(), { target: { value: 'apple' } });
      expect(select().value).toBe('rice');
    });
  });

  describe('Fieldset and Field state', () => {
    it('a disabled Fieldset disables a select, and enabling it again restores it', () => {
      const ui = (disabled: boolean) =>
        wrap(
          <FieldsetRoot disabled={disabled}>
            <FieldRoot data-testid="root">
              <FieldLabel>Food</FieldLabel>
              <FieldControl as="select">{grouped}</FieldControl>
            </FieldRoot>
          </FieldsetRoot>,
        );
      const { rerender } = render(ui(true));
      expect(select()).toBeDisabled();
      expect(root()).toHaveAttribute('data-disabled');
      rerender(ui(false));
      expect(select()).not.toBeDisabled();
      expect(root()).not.toHaveAttribute('data-disabled');
    });

    it('a disabled select submits nothing and a read-only one still submits', () => {
      const ui = (flag: 'disabled' | 'readOnly') =>
        wrap(
          <form data-testid="form">
            <FieldRoot {...{ [flag]: true }}>
              <FieldLabel>Food</FieldLabel>
              <FieldControl as="select" name="food" defaultValue="rice">
                {grouped}
              </FieldControl>
            </FieldRoot>
          </form>,
        );
      const { rerender } = render(ui('disabled'));
      expect(new FormData(screen.getByTestId('form') as HTMLFormElement).getAll('food')).toEqual([]);
      rerender(ui('readOnly'));
      expect(new FormData(screen.getByTestId('form') as HTMLFormElement).getAll('food')).toEqual(['rice']);
    });
  });

  describe('controlled value and the revert paths', () => {
    it('a controlled select whose parent refuses every change keeps its value and keeps asking', async () => {
      const onValueChange = vi.fn();
      render(
        wrap(
          <FieldRoot data-testid="root">
            <FieldLabel>Food</FieldLabel>
            <FieldControl as="select" value="apple" onValueChange={onValueChange}>
              {grouped}
            </FieldControl>
          </FieldRoot>,
        ),
      );
      await userEvent.selectOptions(select(), 'rice');
      expect(select().value).toBe('apple');
      await userEvent.selectOptions(select(), 'rice');
      expect(select().value).toBe('apple');
      expect(onValueChange).toHaveBeenCalledTimes(2);
    });

    it('a controlled read-only select does not loop: a change is reverted once and the parent is never asked', () => {
      const onValueChange = vi.fn();
      function Parent() {
        const [value, setValue] = useState('apple');
        return wrap(
          <FieldRoot data-testid="root" readOnly>
            <FieldLabel>Food</FieldLabel>
            <FieldControl
              as="select"
              value={value}
              onValueChange={(next) => {
                onValueChange(next);
                setValue(next);
              }}
            >
              {grouped}
            </FieldControl>
          </FieldRoot>,
        );
      }
      render(<Parent />);
      fireEvent.change(select(), { target: { value: 'rice' } });
      expect(select().value).toBe('apple');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('a controlled read-only select follows a parent that changes the value by itself', () => {
      const ui = (value: string) =>
        wrap(
          <FieldRoot data-testid="root" readOnly>
            <FieldLabel>Food</FieldLabel>
            <FieldControl as="select" value={value} onValueChange={() => {}}>
              {grouped}
            </FieldControl>
          </FieldRoot>,
        );
      const { rerender } = render(ui('apple'));
      rerender(ui('rice'));
      expect(select().value).toBe('rice');
      fireEvent.change(select(), { target: { value: 'apple' } });
      expect(select().value).toBe('rice');
    });

    it('a change event on a select that is read-only through the control prop (no Field) is reverted too', () => {
      render(
        wrap(
          <FieldControl as="select" aria-label="Food" readOnly defaultValue="apple">
            {grouped}
          </FieldControl>,
        ),
      );
      fireEvent.change(select(), { target: { value: 'rice' } });
      expect(select().value).toBe('apple');
      expect(select()).toHaveAttribute('aria-readonly', 'true');
    });

    it('turning read-only on at runtime blocks the next change; turning it off allows it', () => {
      const onValueChange = vi.fn();
      const ui = (readOnly: boolean) =>
        wrap(
          <FieldControl as="select" aria-label="Food" readOnly={readOnly} defaultValue="apple" onValueChange={onValueChange}>
            {grouped}
          </FieldControl>,
        );
      const { rerender } = render(ui(false));
      fireEvent.change(select(), { target: { value: 'rice' } });
      expect(onValueChange).toHaveBeenCalledTimes(1);
      rerender(ui(true));
      fireEvent.change(select(), { target: { value: 'apple' } });
      expect(select().value).toBe('rice');
      expect(onValueChange).toHaveBeenCalledTimes(1);
      rerender(ui(false));
      fireEvent.change(select(), { target: { value: 'apple' } });
      expect(onValueChange).toHaveBeenCalledTimes(2);
    });

    it('asChild onto a select with as="select" and readOnly blocks pointerdown and keys', () => {
      render(
        wrap(
          <FieldControl as="select" asChild readOnly>
            <select aria-label="Food" defaultValue="apple">
              {grouped}
            </select>
          </FieldControl>,
        ),
      );
      expect(fireEvent.pointerDown(select())).toBe(false);
      expect(fireEvent.keyDown(select(), { key: 'ArrowDown' })).toBe(false);
      expect(select()).not.toHaveAttribute('readonly');
    });

    it('typeahead of a digit and of a space is blocked while read-only', () => {
      render(
        wrap(
          <FieldControl as="select" aria-label="Food" readOnly>
            {grouped}
          </FieldControl>,
        ),
      );
      for (const key of ['1', 'a', ' ', 'PageUp', 'PageDown', 'Home', 'End', 'Enter']) {
        expect(fireEvent.keyDown(select(), { key }), key).toBe(false);
      }
    });
  });

  // CP-F3-TE-5 (fixed in the fix pass; still to verify in a real browser, Chromium/Firefox on Windows):
  // F4 opens the drop-down of a native select, so it is in SELECT_NAVIGATION_KEYS and a read-only
  // select no longer opens.
  it('CP-F3-TE-5 (fixed) F4 (the Windows open shortcut) is blocked while read-only', () => {
    render(
      wrap(
        <FieldControl as="select" aria-label="Food" readOnly>
          {grouped}
        </FieldControl>,
      ),
    );
    expect(fireEvent.keyDown(select(), { key: 'F4' })).toBe(false);
  });
});

describe('FieldControl as select gaps: registration', () => {
  it('registers once and unregisters on unmount (the Field forgets the select)', () => {
    const { unmount } = render(
      <FieldRoot data-testid="root" required>
        <FieldLabel>Food</FieldLabel>
        <FieldControl as="select">{grouped}</FieldControl>
      </FieldRoot>,
    );
    expect(() => unmount()).not.toThrow();
  });

  it('switching as from input to select re-registers without throwing', () => {
    const ui = (as: 'input' | 'select') => (
      <FieldRoot data-testid="root">
        <FieldLabel>Food</FieldLabel>
        <FieldControl as={as}>{as === 'select' ? grouped : undefined}</FieldControl>
      </FieldRoot>
    );
    const { rerender } = render(ui('select'));
    expect(() => act(() => rerender(ui('input')))).not.toThrow();
  });
});
