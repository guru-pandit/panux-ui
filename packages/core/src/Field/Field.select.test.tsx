import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetRoot,
  type FieldControlProps,
  type FieldRootProps,
} from './Field';
import { removeAnnouncer } from './fieldTestUtils';

beforeEach(() => {
  removeAnnouncer();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const options = (
  <>
    <option value="">Pick one</option>
    <option value="a">Alpha</option>
    <option value="b">Beta</option>
    <option value="c">Gamma</option>
  </>
);

interface HarnessProps extends Omit<FieldRootProps, 'children'> {
  controlProps?: FieldControlProps;
  form?: boolean;
}

function Harness({ controlProps, form, ...root }: HarnessProps) {
  const field = (
    <FieldRoot data-testid="root" {...root}>
      <FieldLabel>Plan</FieldLabel>
      <FieldDescription>Choose a plan.</FieldDescription>
      <FieldError />
      <FieldControl as="select" {...controlProps}>
        {options}
      </FieldControl>
    </FieldRoot>
  );
  return form ? <form data-testid="form">{field}</form> : field;
}

const select = () => screen.getByRole('combobox') as HTMLSelectElement;
const root = () => screen.getByTestId('root');

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('FieldControl as select (%s)', (_name, wrap) => {
  describe('rendering and wiring', () => {
    it('renders a native select with its options, named by the Field label', () => {
      render(wrap(<Harness />));
      expect(select().tagName).toBe('SELECT');
      expect(screen.getByRole('combobox', { name: 'Plan' })).toBe(select());
      expect(select().options).toHaveLength(4);
      expect(screen.getByText('Plan')).toHaveAttribute('for', select().id);
    });

    it('registers: the label for, the description and the error wire to the select', async () => {
      render(wrap(<Harness required />));
      expect(select().id).toMatch(/-control$/);
      expect(select()).toHaveAccessibleDescription('Choose a plan.');
      await userEvent.click(select());
      await userEvent.tab();
      expect(select()).toHaveAttribute('aria-invalid', 'true');
      expect(select().getAttribute('aria-describedby')).toContain(
        screen.getByText(select().validationMessage).id,
      );
    });

    it('honours a consumer id and the label follows it', () => {
      render(wrap(<Harness controlProps={{ id: 'mine' }} />));
      expect(select().id).toBe('mine');
      expect(screen.getByText('Plan')).toHaveAttribute('for', 'mine');
    });

    it('forwards the ref (the element is the select) and spreads DOM props', () => {
      const ref = createRef<HTMLSelectElement>();
      render(
        wrap(
          <FieldControl
            as="select"
            ref={ref}
            aria-label="Plan"
            data-testid="s"
            name="plan"
            className="custom"
          >
            {options}
          </FieldControl>,
        ),
      );
      expect(ref.current).toBe(screen.getByTestId('s'));
      expect(ref.current?.tagName).toBe('SELECT');
      expect(ref.current).toHaveAttribute('name', 'plan');
      expect(ref.current).toHaveClass('custom');
    });

    it('works standalone, outside a Field', () => {
      render(
        wrap(
          <FieldControl as="select" aria-label="Plan" required invalid>
            {options}
          </FieldControl>,
        ),
      );
      expect(select()).toHaveAttribute('aria-invalid', 'true');
      expect(select()).toBeRequired();
      expect(select()).toHaveAttribute('data-invalid');
      expect(select()).toHaveAttribute('data-required');
    });
  });

  describe('the five state attributes', () => {
    it('writes data-invalid, data-validating, data-required, data-disabled and data-readonly from the Field', () => {
      render(wrap(<Harness required disabled readOnly invalid />));
      expect(select()).toHaveAttribute('data-required');
      expect(select()).toHaveAttribute('data-disabled');
      expect(select()).toHaveAttribute('data-readonly');
      expect(select()).toHaveAttribute('data-invalid');
      expect(select()).not.toHaveAttribute('data-validating');
      expect(root()).toHaveAttribute('data-readonly');
    });

    it('shows data-validating while an async validator runs', async () => {
      let release: (value: string | null) => void = () => {};
      const validate = () =>
        new Promise<string | null>((resolve) => {
          release = resolve;
        });
      render(wrap(<Harness validate={validate} validateOn="change" />));
      await userEvent.selectOptions(select(), 'a');
      expect(select()).toHaveAttribute('data-validating');
      release(null);
      await vi.waitFor(() => expect(select()).not.toHaveAttribute('data-validating'));
    });

    it('a disabled Fieldset disables the select', () => {
      render(
        wrap(
          <FieldsetRoot disabled>
            <Harness />
          </FieldsetRoot>,
        ),
      );
      expect(select()).toBeDisabled();
      expect(select()).toHaveAttribute('data-disabled');
    });

    it('passes a consumer aria-invalid through only while the control is valid', () => {
      const { rerender } = render(wrap(<Harness controlProps={{ 'aria-invalid': 'grammar' }} />));
      expect(select()).toHaveAttribute('aria-invalid', 'grammar');
      rerender(wrap(<Harness invalid controlProps={{ 'aria-invalid': 'grammar' }} />));
      expect(select()).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('validation', () => {
    it('required with the empty placeholder selected is valueMissing, and becomes valid on a pick', async () => {
      render(wrap(<Harness required />));
      expect(select().validity.valueMissing).toBe(true);
      await userEvent.click(select());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      expect(select()).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(select().validationMessage)).toBeInTheDocument();
      await userEvent.selectOptions(select(), 'b');
      expect(select().validity.valueMissing).toBe(false);
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(select()).not.toHaveAttribute('aria-invalid');
    });

    it('mirrors a validator message into setCustomValidity and clears it when the value is fine', async () => {
      const validate = vi.fn((value: string) => (value === 'c' ? 'Gamma is retired' : null));
      render(wrap(<Harness validate={validate} validateOn="change" />));
      await userEvent.selectOptions(select(), 'c');
      expect(validate).toHaveBeenCalledWith('c', expect.anything());
      expect(root()).toHaveAttribute('data-invalid');
      expect(select().validity.customError).toBe(true);
      expect(select().validationMessage).toBe('Gamma is retired');
      expect(screen.getByText('Gamma is retired')).toBeInTheDocument();
      await userEvent.selectOptions(select(), 'a');
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(select().validity.customError).toBe(false);
    });

    it('validates on blur by default', async () => {
      const validate = vi.fn(() => 'No');
      render(wrap(<Harness validate={validate} />));
      await userEvent.selectOptions(select(), 'a');
      expect(validate).not.toHaveBeenCalled();
      await userEvent.tab();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('a disabled select is not validated', async () => {
      const validate = vi.fn(() => 'No');
      render(wrap(<Harness disabled validate={validate} />));
      fireEvent.blur(select());
      expect(validate).not.toHaveBeenCalled();
    });
  });

  describe('value and change', () => {
    it('is uncontrolled with defaultValue and reports onValueChange(value, event) and onChange', async () => {
      const onValueChange = vi.fn();
      const onChange = vi.fn();
      render(wrap(<Harness controlProps={{ defaultValue: 'b', onValueChange, onChange }} />));
      expect(select().value).toBe('b');
      await userEvent.selectOptions(select(), 'c');
      expect(select().value).toBe('c');
      expect(onValueChange).toHaveBeenCalledWith('c', expect.objectContaining({ type: 'change' }));
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('is controlled with value and onValueChange', async () => {
      const seen: string[] = [];
      function Controlled() {
        return (
          <Harness
            controlProps={{ value: 'a', onValueChange: (value) => seen.push(value) }}
          />
        );
      }
      render(wrap(<Controlled />));
      await userEvent.selectOptions(select(), 'b');
      expect(seen).toEqual(['b']);
      // Controlled: the value stays until the parent moves it.
      expect(select().value).toBe('a');
    });

    it('form.reset() restores the default value (the value is native, not mirrored)', async () => {
      render(wrap(<Harness form controlProps={{ defaultValue: 'b' }} />));
      await userEvent.selectOptions(select(), 'c');
      (screen.getByTestId('form') as HTMLFormElement).reset();
      expect(select().value).toBe('b');
    });
  });

  describe('asChild', () => {
    it('lifts the state onto a select child and keeps its own props and ref', () => {
      const childRef = createRef<HTMLSelectElement>();
      render(
        wrap(
          <FieldRoot required>
            <FieldLabel>Plan</FieldLabel>
            <FieldControl as="select" asChild>
              <select ref={childRef} className="child" data-extra="x">
                {options}
              </select>
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(select()).toBe(childRef.current);
      expect(select()).toHaveClass('child');
      expect(select()).toHaveAttribute('data-extra', 'x');
      expect(select()).toBeRequired();
      expect(select()).toHaveAttribute('data-required');
      expect(screen.getByRole('combobox', { name: 'Plan' })).toBe(select());
    });

    it('honours the child id and OR-s in the child disabled and required', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Plan</FieldLabel>
            <FieldControl as="select" asChild>
              <select id="kid" required disabled>
                {options}
              </select>
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(select().id).toBe('kid');
      expect(screen.getByText('Plan')).toHaveAttribute('for', 'kid');
      expect(select()).toBeRequired();
      expect(select()).toBeDisabled();
    });

    it('a read-only asChild select gets the emulation, not a native readonly', () => {
      render(
        wrap(
          <FieldRoot readOnly>
            <FieldLabel>Plan</FieldLabel>
            <FieldControl as="select" asChild>
              <select defaultValue="a">{options}</select>
            </FieldControl>
          </FieldRoot>,
        ),
      );
      expect(select()).not.toHaveAttribute('readonly');
      expect(select()).toHaveAttribute('aria-readonly', 'true');
      expect(select()).toHaveAttribute('data-readonly');
    });
  });

  describe('read-only emulation', () => {
    it('emits no native readonly, but aria-readonly and data-readonly', () => {
      render(wrap(<Harness readOnly />));
      expect(select()).not.toHaveAttribute('readonly');
      expect(select()).toHaveAttribute('aria-readonly', 'true');
      expect(select()).toHaveAttribute('data-readonly');
    });

    it('a select that is not read-only has none of the three', () => {
      render(wrap(<Harness />));
      expect(select()).not.toHaveAttribute('readonly');
      expect(select()).not.toHaveAttribute('aria-readonly');
      expect(select()).not.toHaveAttribute('data-readonly');
    });

    it('blocks opening on pointerdown and mousedown, and still focuses the select', () => {
      render(wrap(<Harness readOnly />));
      const pointer = new Event('pointerdown', { bubbles: true, cancelable: true });
      select().dispatchEvent(pointer);
      expect(pointer.defaultPrevented).toBe(true);
      expect(select()).toHaveFocus();
      select().blur();
      expect(fireEvent.mouseDown(select())).toBe(false);
      expect(select()).toHaveFocus();
    });

    it.each([
      [' '],
      ['Enter'],
      ['ArrowDown'],
      ['ArrowUp'],
      ['Home'],
      ['End'],
      ['PageUp'],
      ['PageDown'],
      ['b'],
      ['B'],
      ['1'],
    ])('prevents the default of the %j key', (key) => {
      render(wrap(<Harness readOnly />));
      expect(fireEvent.keyDown(select(), { key })).toBe(false);
    });

    it('prevents Alt+ArrowDown (the open shortcut)', () => {
      render(wrap(<Harness readOnly />));
      expect(fireEvent.keyDown(select(), { key: 'ArrowDown', altKey: true })).toBe(false);
    });

    it.each([['Tab'], ['Escape'], ['F5']])('leaves %s alone', (key) => {
      render(wrap(<Harness readOnly />));
      expect(fireEvent.keyDown(select(), { key })).toBe(true);
    });

    it('leaves shortcuts such as Ctrl+C alone', () => {
      render(wrap(<Harness readOnly />));
      expect(fireEvent.keyDown(select(), { key: 'c', ctrlKey: true })).toBe(true);
      expect(fireEvent.keyDown(select(), { key: 'c', metaKey: true })).toBe(true);
    });

    it('does not block keys on a select that is not read-only', () => {
      render(wrap(<Harness />));
      expect(fireEvent.keyDown(select(), { key: 'ArrowDown' })).toBe(true);
      expect(fireEvent.mouseDown(select())).toBe(true);
    });

    it('reverts a change event to the last value and calls no change handler', () => {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      render(wrap(<Harness readOnly controlProps={{ defaultValue: 'b', onChange, onValueChange }} />));
      fireEvent.change(select(), { target: { value: 'c' } });
      expect(select().value).toBe('b');
      expect(onChange).not.toHaveBeenCalled();
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('reverts every change, not only the first', () => {
      render(wrap(<Harness readOnly controlProps={{ defaultValue: 'a' }} />));
      fireEvent.change(select(), { target: { value: 'b' } });
      expect(select().value).toBe('a');
      fireEvent.change(select(), { target: { value: 'c' } });
      expect(select().value).toBe('a');
    });

    it('reverts to the value in place when focus arrived (a form.reset() between renders is respected)', () => {
      render(wrap(<Harness form readOnly controlProps={{ defaultValue: 'a' }} />));
      select().value = 'c';
      fireEvent.focus(select());
      fireEvent.change(select(), { target: { value: 'b' } });
      expect(select().value).toBe('c');
    });

    it('a controlled read-only select keeps the controlled value', () => {
      const onValueChange = vi.fn();
      render(wrap(<Harness readOnly controlProps={{ value: 'b', onValueChange }} />));
      fireEvent.change(select(), { target: { value: 'c' } });
      expect(select().value).toBe('b');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('a change works again once read-only is lifted', () => {
      const onValueChange = vi.fn();
      const { rerender } = render(
        wrap(<Harness readOnly controlProps={{ defaultValue: 'a', onValueChange }} />),
      );
      rerender(wrap(<Harness controlProps={{ defaultValue: 'a', onValueChange }} />));
      fireEvent.change(select(), { target: { value: 'c' } });
      expect(select().value).toBe('c');
      expect(onValueChange).toHaveBeenCalledWith('c', expect.anything());
    });

    it('still runs the consumer handlers on the blocked events', () => {
      const onKeyDown = vi.fn();
      const onPointerDown = vi.fn();
      const onMouseDown = vi.fn();
      const onFocus = vi.fn();
      render(wrap(<Harness readOnly controlProps={{ onKeyDown, onPointerDown, onMouseDown, onFocus }} />));
      fireEvent.focus(select());
      select().dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
      fireEvent.mouseDown(select());
      fireEvent.keyDown(select(), { key: 'ArrowDown' });
      expect(onFocus).toHaveBeenCalled();
      expect(onPointerDown).toHaveBeenCalled();
      expect(onMouseDown).toHaveBeenCalled();
      expect(onKeyDown).toHaveBeenCalled();
    });

    it('still submits the value with a form', () => {
      render(
        wrap(
          <Harness form readOnly controlProps={{ name: 'plan', defaultValue: 'b' }} />,
        ),
      );
      const form = screen.getByTestId('form') as HTMLFormElement;
      expect(new FormData(form).get('plan')).toBe('b');
    });

    it('is not validated and takes no validator run (read-only, as an input)', async () => {
      const validate = vi.fn(() => 'No');
      render(wrap(<Harness readOnly validate={validate} />));
      select().focus();
      await userEvent.tab();
      expect(validate).not.toHaveBeenCalled();
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('does not revert through tab navigation: focus and blur leave the value alone', async () => {
      render(wrap(<Harness readOnly controlProps={{ defaultValue: 'c' }} />));
      await userEvent.tab();
      expect(select()).toHaveFocus();
      await userEvent.tab();
      expect(select().value).toBe('c');
    });
  });

  describe('existing elements are unchanged', () => {
    it('an input still gets native readonly and no aria-readonly', () => {
      render(
        wrap(
          <FieldRoot readOnly>
            <FieldLabel>Name</FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('readonly');
      expect(input).not.toHaveAttribute('aria-readonly');
    });

    it('a textarea still gets native readonly', () => {
      render(
        wrap(
          <FieldRoot readOnly>
            <FieldLabel>Name</FieldLabel>
            <FieldControl as="textarea" />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
    });
  });
});
