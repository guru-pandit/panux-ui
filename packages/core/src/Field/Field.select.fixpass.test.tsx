import { fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldControl, FieldLabel, FieldRoot } from './Field';
import { removeAnnouncer } from './fieldTestUtils';

/*
 * CP-F3 fix pass for the Field select: CR-3 (a read-only select is never natively
 * required), TE-5 (F4), S-3 (a plain select child is detected), S-8 (multiple
 * warns). warnOnce keeps one process-wide set per file.
 */

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  removeAnnouncer();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});
const messages = () => warn.mock.calls.map((call) => String(call[0]));

const choices = (
  <>
    <option value="">Pick one</option>
    <option value="a">Alpha</option>
    <option value="b">Beta</option>
  </>
);
const select = () => screen.getByRole('combobox') as HTMLSelectElement;
const form = () => screen.getByTestId('form') as HTMLFormElement;

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field select fix pass (%s)', (_name, wrap) => {
  describe('CR-3: a read-only select is not natively required', () => {
    const field = (props: ComponentPropsWithoutRef<'select'> & { readOnly?: boolean; required?: boolean }) => (
      <form data-testid="form">
        <FieldRoot>
          <FieldLabel>Plan</FieldLabel>
          <FieldControl as="select" name="plan" {...props}>
            {choices}
          </FieldControl>
        </FieldRoot>
      </form>
    );

    it('an empty read-only required select does not block a native submit', () => {
      render(wrap(field({ required: true, readOnly: true })));
      expect(select().required).toBe(false);
      expect(form().checkValidity()).toBe(true);
      expect(select().validity.valueMissing).toBe(false);
    });

    it('it still says it is required and read-only to assistive technology and styling', () => {
      render(wrap(field({ required: true, readOnly: true })));
      expect(select()).toHaveAttribute('data-required', '');
      expect(select()).toHaveAttribute('data-readonly', '');
      expect(select()).toHaveAttribute('aria-readonly', 'true');
      expect(select()).toHaveAttribute('aria-required', 'true');
    });

    it('a required select that is not read-only is invalid while empty and valid once picked', () => {
      render(wrap(field({ required: true })));
      expect(select().required).toBe(true);
      expect(select()).not.toHaveAttribute('aria-required');
      expect(form().checkValidity()).toBe(false);
      expect(select().validity.valueMissing).toBe(true);
      fireEvent.change(select(), { target: { value: 'a' } });
      expect(form().checkValidity()).toBe(true);
    });

    it('read-only toggled on and off follows the native required attribute', () => {
      const { rerender } = render(wrap(field({ required: true })));
      expect(select().required).toBe(true);
      rerender(wrap(field({ required: true, readOnly: true })));
      expect(select().required).toBe(false);
      expect(form().checkValidity()).toBe(true);
      rerender(wrap(field({ required: true })));
      expect(select().required).toBe(true);
      expect(form().checkValidity()).toBe(false);
    });

    it('a select that is not required has neither', () => {
      render(wrap(field({ readOnly: true })));
      expect(select().required).toBe(false);
      expect(select()).not.toHaveAttribute('aria-required');
    });
  });

  describe('TE-5: F4 is blocked while read-only', () => {
    it('F4 (the Windows open shortcut) is prevented on a read-only select and not otherwise', () => {
      const { rerender } = render(
        wrap(
          <FieldControl as="select" aria-label="Food" readOnly>
            {choices}
          </FieldControl>,
        ),
      );
      expect(fireEvent.keyDown(select(), { key: 'F4' })).toBe(false);
      rerender(
        wrap(
          <FieldControl as="select" aria-label="Food">
            {choices}
          </FieldControl>,
        ),
      );
      expect(fireEvent.keyDown(select(), { key: 'F4' })).toBe(true);
    });

    it('other function keys and Tab still work while read-only', () => {
      render(
        wrap(
          <FieldControl as="select" aria-label="Food" readOnly>
            {choices}
          </FieldControl>,
        ),
      );
      for (const key of ['F1', 'F5', 'Tab', 'Escape']) {
        expect(fireEvent.keyDown(select(), { key }), key).toBe(true);
      }
    });
  });

  describe('S-3: a plain select child is detected', () => {
    it('asChild onto a <select> is read-only without passing as="select"', () => {
      render(
        wrap(
          <FieldControl asChild readOnly>
            <select aria-label="Food">{choices}</select>
          </FieldControl>,
        ),
      );
      expect(select()).toHaveAttribute('aria-readonly', 'true');
      expect(select()).not.toHaveAttribute('readonly');
      expect(fireEvent.keyDown(select(), { key: 'ArrowDown' })).toBe(false);
      expect(fireEvent.keyDown(select(), { key: 'F4' })).toBe(false);
    });

    it('a select child is validated as a select: required and read-only does not block submit', () => {
      render(
        wrap(
          <form data-testid="form">
            <FieldControl asChild readOnly required>
              <select aria-label="Food">{choices}</select>
            </FieldControl>
          </form>,
        ),
      );
      expect(select().required).toBe(false);
      expect(form().checkValidity()).toBe(true);
    });

    it('a component child still needs as="select"', () => {
      function PlanSelect(props: ComponentPropsWithoutRef<'select'>) {
        return <select {...props}>{choices}</select>;
      }
      render(
        wrap(
          <FieldControl asChild readOnly as="select">
            <PlanSelect aria-label="Food" />
          </FieldControl>,
        ),
      );
      expect(select()).toHaveAttribute('aria-readonly', 'true');
      expect(fireEvent.keyDown(select(), { key: 'ArrowDown' })).toBe(false);
    });

    it('asChild onto an <input> is unchanged: native readonly', () => {
      render(
        wrap(
          <FieldControl asChild readOnly>
            <input aria-label="Name" />
          </FieldControl>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
    });
  });
});

describe('S-8: multiple on a Field select warns', () => {
  it('warns once, names the prop, and still renders', () => {
    render(
      <FieldControl as="select" multiple aria-label="Food">
        {choices}
      </FieldControl>,
    );
    expect(messages().filter((m) => m.includes('`multiple`'))).toHaveLength(1);
    expect(document.querySelector('select')).not.toBeNull();
  });
});
