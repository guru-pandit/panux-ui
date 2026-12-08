import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldDescription,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
  type FieldHandle,
  type FieldValidator,
} from '../Field/Field';
import { FormRoot } from '../Form/Form';
import { removeAnnouncer, settle } from '../Checkbox/toggleTestUtils';
import { SliderFixture } from './sliderTestUtils';

const thumbInput = (index = 0) =>
  screen.getByTestId(`thumb-${index}`).querySelector('input') as HTMLInputElement;

function SliderField({
  validate,
  validateOn,
  disabled,
  readOnly,
  required,
  sliderProps,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  sliderProps?: object;
}) {
  const range = Array.isArray((sliderProps as { defaultValue?: number[] } | undefined)?.defaultValue) &&
    ((sliderProps as { defaultValue: number[] }).defaultValue.length === 2);
  return (
    <FieldRoot
      validate={validate}
      validateOn={validateOn}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      data-testid="field"
    >
      <FieldLabel data-testid="field-label">Volume</FieldLabel>
      <FieldDescription data-testid="description">How loud</FieldDescription>
      <FieldError data-testid="error" />
      <SliderFixture withName={range} name="vol" {...sliderProps} />
    </FieldRoot>
  );
}

function key(name: string, index = 0): void {
  if (document.activeElement !== thumbInput(index)) act(() => thumbInput(index).focus());
  fireEvent.keyDown(thumbInput(index), { key: name });
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('A single-thumb Slider in a Field (%s)', (_label, wrap) => {
  it('Field.Label names the thumb input through for (labelMode for)', () => {
    render(wrap(<SliderField sliderProps={{ defaultValue: [10] }} />));
    expect(screen.getByRole('slider', { name: 'Volume' })).toBe(thumbInput());
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', thumbInput().id);
    expect(screen.getByTestId('root')).not.toHaveAttribute('aria-labelledby');
    expect(screen.getByTestId('root')).not.toHaveAttribute('role');
    expect(thumbInput()).not.toHaveAttribute('aria-labelledby');
  });

  it('a consumer id on the thumb is honoured and the label follows it', () => {
    render(
      wrap(
        <FieldRoot>
          <FieldLabel data-testid="field-label">Volume</FieldLabel>
          <SliderFixture withName={false} defaultValue={[1]} />
        </FieldRoot>,
      ),
    );
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', thumbInput().id);
  });

  it('the description and the error describe the thumb input', async () => {
    render(wrap(<SliderField validate={() => 'Too loud'} validateOn="change" sliderProps={{ defaultValue: [10] }} />));
    await settle();
    expect(thumbInput().getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
    key('ArrowRight');
    await settle();
    expect(thumbInput().getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
    expect(thumbInput()).toHaveAttribute('aria-invalid', 'true');
    expect(thumbInput()).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('error')).toHaveTextContent('Too loud');
  });

  it('the validator receives String(value) and the thumb input as its element', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<SliderField validate={validate} validateOn="change" sliderProps={{ defaultValue: [10] }} />));
    key('PageUp');
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('20');
    expect(validate.mock.calls.at(-1)![1].element).toBe(thumbInput());
  });

  it('a native input event validates under validateOn="change"', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<SliderField validate={validate} validateOn="change" sliderProps={{ defaultValue: [10] }} />));
    fireEvent.change(thumbInput(), { target: { value: '33' } });
    await settle();
    expect(validate.mock.calls.at(-1)![0]).toBe('33');
  });

  it('validates on blur under the default validateOn', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<SliderField validate={validate} sliderProps={{ defaultValue: [10] }} />));
    act(() => thumbInput().focus());
    expect(validate).not.toHaveBeenCalled();
    act(() => thumbInput().blur());
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('10');
  });

  it('the Field mirrors an error into setCustomValidity on the thumb input', async () => {
    render(
      wrap(
        <SliderField
          validate={(value) => (Number(value) > 50 ? 'Max is 50' : null)}
          validateOn="change"
          sliderProps={{ defaultValue: [10] }}
        />,
      ),
    );
    fireEvent.change(thumbInput(), { target: { value: '80' } });
    await settle();
    expect(thumbInput().validationMessage).toBe('Max is 50');
    expect(thumbInput().validity.customError).toBe(true);
    fireEvent.change(thumbInput(), { target: { value: '20' } });
    await settle();
    expect(thumbInput().validity.customError).toBe(false);
  });

  it('a Field disabled disables the thumb and a Field readOnly marks it read-only (and it is not validated)', async () => {
    const { unmount } = render(wrap(<SliderField disabled sliderProps={{ defaultValue: [10] }} />));
    expect(thumbInput()).toBeDisabled();
    expect(thumbInput()).toHaveAttribute('data-disabled', '');
    unmount();
    const validate = vi.fn<FieldValidator>(() => 'no');
    render(wrap(<SliderField readOnly validate={validate} sliderProps={{ defaultValue: [10] }} />));
    expect(thumbInput()).toHaveAttribute('aria-readonly', 'true');
    expect(thumbInput()).toHaveAttribute('data-readonly', '');
    act(() => thumbInput().focus());
    act(() => thumbInput().blur());
    await settle();
    expect(validate).not.toHaveBeenCalled();
  });

  it('a Field required is reflected as data-required and the required attribute, but never blocks (no validity effect)', async () => {
    render(wrap(<SliderField required sliderProps={{ defaultValue: [10] }} />));
    expect(thumbInput()).toHaveAttribute('data-required', '');
    expect(thumbInput()).toHaveAttribute('required');
    act(() => thumbInput().focus());
    act(() => thumbInput().blur());
    await settle();
    expect(thumbInput().validity.valueMissing).toBe(false);
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
  });

  it('shows data-validating while an async validator runs', async () => {
    let resolve!: (value: string | null) => void;
    const validate: FieldValidator = () => new Promise<string | null>((r) => (resolve = r));
    render(wrap(<SliderField validate={validate} sliderProps={{ defaultValue: [10] }} />));
    act(() => thumbInput().focus());
    act(() => thumbInput().blur());
    await settle();
    expect(thumbInput()).toHaveAttribute('data-validating', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-validating', '');
    await act(async () => resolve(null));
    await settle();
    expect(thumbInput()).not.toHaveAttribute('data-validating');
  });
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('A range Slider in a Field (%s)', (_label, wrap) => {
  const range = { defaultValue: [20, 70] };

  it('the Root group is labelled by the Field label, the label has no for, and each thumb keeps its own name', async () => {
    render(wrap(<SliderField sliderProps={range} />));
    await settle();
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('role', 'group');
    expect(root).toHaveAttribute('aria-labelledby', screen.getByTestId('field-label').id);
    expect(screen.getByTestId('field-label')).not.toHaveAttribute('for');
    expect(screen.getByRole('group', { name: 'Volume' })).toBe(root);
    expect(screen.getByRole('slider', { name: 'Minimum' })).toBe(thumbInput(0));
    expect(screen.getByRole('slider', { name: 'Maximum' })).toBe(thumbInput(1));
  });

  it('the group is described by the description and the error', async () => {
    render(wrap(<SliderField validate={() => 'Bad range'} validateOn="change" sliderProps={range} />));
    await settle();
    expect(screen.getByTestId('root')).toHaveAttribute('aria-describedby', screen.getByTestId('description').id);
    key('ArrowRight', 0);
    await settle();
    expect(screen.getByTestId('root').getAttribute('aria-describedby')).toBe(
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
  });

  it('the validator receives the joined value and the array of values', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(wrap(<SliderField validate={validate} validateOn="change" sliderProps={range} />));
    key('ArrowRight', 0);
    await settle();
    const call = validate.mock.calls.at(-1)!;
    expect(call[0]).toBe('21,70');
    expect(call[1].values).toEqual(['21', '70']);
  });

  it('validates on blur only when focus leaves the group, not when it moves between the thumbs', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(
      wrap(
        <>
          <SliderField validate={validate} sliderProps={range} />
          <button type="button">after</button>
        </>,
      ),
    );
    act(() => thumbInput(0).focus());
    await user.tab();
    expect(thumbInput(1)).toHaveFocus();
    await settle();
    expect(validate).not.toHaveBeenCalled();
    await user.tab();
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('20,70');
  });

  it('the Field error lands on the first thumb input as its custom validity', async () => {
    render(wrap(<SliderField validate={() => 'Bad range'} validateOn="change" sliderProps={range} />));
    key('ArrowRight', 1);
    await settle();
    expect(thumbInput(0).validationMessage).toBe('Bad range');
    expect(screen.getByTestId('field')).toHaveAttribute('data-invalid');
  });

  it('the thumb inputs do not take the Field control id (the Root group does)', async () => {
    render(wrap(<SliderField sliderProps={range} />));
    await settle();
    expect(screen.getByTestId('root').id).not.toBe('');
    expect(thumbInput(0).id).not.toBe(screen.getByTestId('root').id);
    expect(thumbInput(1).id).not.toBe(screen.getByTestId('root').id);
    expect(thumbInput(0).id).not.toBe(thumbInput(1).id);
  });

  it('data-required on the group and the thumbs, with no validity effect', async () => {
    render(wrap(<SliderField required sliderProps={range} />));
    expect(screen.getByTestId('root')).toHaveAttribute('data-required', '');
    expect(thumbInput(0)).toHaveAttribute('data-required', '');
    expect(thumbInput(1).validity.valueMissing).toBe(false);
  });
});

describe('Slider in a Field when the thumb count changes', () => {
  it('re-registers: a slider that becomes a range is labelled by the group', async () => {
    function Switcher({ two }: { two: boolean }) {
      return (
        <FieldRoot>
          <FieldLabel data-testid="field-label">Volume</FieldLabel>
          <SliderFixture withName={two} value={two ? [20, 70] : [20]} onValueChange={() => {}} />
        </FieldRoot>
      );
    }
    const { rerender } = render(<Switcher two={false} />);
    await settle();
    expect(screen.getByTestId('field-label')).toHaveAttribute('for', thumbInput().id);
    rerender(<Switcher two />);
    await settle();
    expect(screen.getByTestId('field-label')).not.toHaveAttribute('for');
    expect(screen.getByTestId('root')).toHaveAttribute('aria-labelledby', screen.getByTestId('field-label').id);
  });
});

describe('Slider with a Form seam', () => {
  function createSeam() {
    const live = new Set<FieldHandle>();
    const seam: FieldFormSeam = {
      announcementsSuppressed: false,
      formElement: () => document.querySelector('form'),
      notify() {},
      register(handle) {
        live.add(handle);
        return () => {
          live.delete(handle);
        };
      },
    };
    return { seam, live };
  }

  it('registers once under its name, with the first thumb input as the element, and unregisters on unmount', () => {
    const { seam, live } = createSeam();
    const { unmount } = render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <SliderField sliderProps={{ defaultValue: [10] }} />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(live.size).toBe(1);
    const handle = [...live][0]!;
    expect(handle.name).toBe('vol');
    expect(handle.element()).toBe(thumbInput());
    unmount();
    expect(live.size).toBe(0);
  });

  it('a range registers once, with the group as the Field control and the first thumb input as the validity target', () => {
    const { seam, live } = createSeam();
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <SliderField sliderProps={{ defaultValue: [10, 40] }} />
        </form>
      </FieldFormContext.Provider>,
    );
    expect(live.size).toBe(1);
    expect([...live][0]!.element()).toBe(thumbInput(0));
  });

  it('submits every thumb under the name through a Form action', async () => {
    removeAnnouncer();
    const seen: string[][] = [];
    const user = userEvent.setup();
    render(
      <FormRoot data-testid="form" onAction={(data) => void seen.push(data.getAll('vol') as string[])} resetAfter={0}>
        <SliderField sliderProps={{ defaultValue: [10, 40] }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(screen.getByText('Send'));
    await settle();
    expect(seen).toEqual([['10', '40']]);
  });

  it('a Form error for the name shows on the field', async () => {
    removeAnnouncer();
    render(
      <FormRoot data-testid="form" errors={{ vol: 'Server says no' }} onAction={() => {}} resetAfter={0}>
        <SliderField sliderProps={{ defaultValue: [10] }} />
      </FormRoot>,
    );
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Server says no');
  });
});
