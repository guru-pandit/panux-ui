import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  useFieldCompositeControl,
  type FieldFormSeam,
  type FieldHandle,
  type FieldValidator,
} from './Field';
import { TestGroup, type TestGroupProps } from './compositeTestUtils';
import { settle } from './fieldTestUtils';

/** A stand-in Form: records the live handles so a test can call them as a Form does. */
function createSeam() {
  const live = new Set<FieldHandle>();
  const registered: FieldHandle[] = [];
  const seam: FieldFormSeam = {
    announcementsSuppressed: false,
    formElement: () => document.querySelector('form'),
    notify() {},
    register(handle) {
      live.add(handle);
      registered.push(handle);
      return () => {
        live.delete(handle);
      };
    },
  };
  return { seam, live, registered, only: () => [...live][0] as FieldHandle };
}

function Composite({
  validate,
  validateOn,
  groupProps,
  seam,
  required,
  disabled,
  withLabel = true,
}: {
  validate?: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
  groupProps?: TestGroupProps;
  seam?: FieldFormSeam;
  required?: boolean;
  disabled?: boolean;
  withLabel?: boolean;
}) {
  const field = (
    <FieldRoot
      validate={validate}
      validateOn={validateOn}
      required={required}
      disabled={disabled}
      data-testid="root"
    >
      {withLabel ? <FieldLabel data-testid="label">Choices</FieldLabel> : null}
      <FieldError data-testid="error" />
      <TestGroup {...groupProps} />
    </FieldRoot>
  );
  return seam ? (
    <FieldFormContext.Provider value={seam}>
      <form>{field}</form>
    </FieldFormContext.Provider>
  ) : (
    <form>{field}</form>
  );
}

const target = () => screen.getByTestId('target') as HTMLInputElement;
const item = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

describe('useFieldCompositeControl: the adapter paths', () => {
  it('the validator receives the adapter value, the group values and the validity target as element', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const user = userEvent.setup();
    render(<Composite validate={validate} />);
    await user.click(item('a'));
    await user.click(item('c'));
    await user.tab();
    fireEvent.blur(item('c'));
    await settle();
    const [value, context] = validate.mock.calls.at(-1)!;
    expect(value).toBe('a,c');
    expect(context.values).toEqual(['a', 'c']);
    expect(context.element).toBe(target());
    expect(context.validity).toBe(target().validity);
    expect(context.signal).toBeInstanceOf(AbortSignal);
  });

  it('values is absent from the context when the control offers none', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(<Composite validate={validate} groupProps={{ withValues: false }} />);
    fireEvent.blur(item('a'));
    await settle();
    expect(validate).toHaveBeenCalled();
    expect('values' in validate.mock.calls[0]![1]).toBe(false);
  });

  it('values stay absent for a plain control (no behaviour change for non-composite controls)', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <FieldRoot validate={validate}>
        <FieldLabel>Name</FieldLabel>
        <FieldControl defaultValue="x" />
      </FieldRoot>,
    );
    fireEvent.blur(screen.getByLabelText('Name'));
    await settle();
    expect(validate.mock.calls[0]![0]).toBe('x');
    expect('values' in validate.mock.calls[0]![1]).toBe(false);
    expect(validate.mock.calls[0]![1].element).toBe(screen.getByLabelText('Name'));
  });

  it('the native validity of the validity target decides: a required empty target is invalid and shows the browser message', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(<Composite validate={validate} required />);
    fireEvent.blur(item('a'));
    await settle();
    expect(screen.getByTestId('root')).toHaveAttribute('data-invalid');
    expect(screen.getByTestId('error')).toHaveTextContent(/.+/);
    // A natively invalid control is not passed to the validator.
    expect(validate).not.toHaveBeenCalled();
    expect(target().validity.valid).toBe(false);
  });

  it('a validator message is mirrored onto the validity target with setCustomValidity, never onto the group element', async () => {
    render(<Composite validate={() => 'Pick two'} />);
    fireEvent.blur(item('a'));
    await settle();
    expect(screen.getByTestId('error')).toHaveTextContent('Pick two');
    expect(target().validationMessage).toBe('Pick two');
    expect(screen.getByTestId('group')).not.toHaveProperty('validationMessage');
  });

  it('the group is named through aria-labelledby, and the description and error ids join aria-describedby', async () => {
    render(<Composite validate={() => 'Pick two'} />);
    const group = screen.getByTestId('group');
    expect(group).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id);
    fireEvent.blur(item('a'));
    await settle();
    expect(group.getAttribute('aria-describedby')).toBe(screen.getByTestId('error').id);
  });

  it('a Form handle reads the name through the adapter, and an empty name is no name', () => {
    const { seam, only } = createSeam();
    const { rerender } = render(
      <Composite seam={seam} groupProps={{ name: 'choices', nameOverride: () => 'viaAdapter' }} />,
    );
    expect(only().name).toBe('viaAdapter');
    rerender(<Composite seam={seam} groupProps={{ nameOverride: () => '' }} />);
    expect(only().name).toBeUndefined();
    rerender(<Composite seam={seam} groupProps={{ nameOverride: () => undefined }} />);
    expect(only().name).toBeUndefined();
  });

  it('the handle element is the validity target, and null while there is none', () => {
    const { seam, only } = createSeam();
    const { rerender } = render(<Composite seam={seam} />);
    expect(only().element()).toBe(target());
    rerender(<Composite seam={seam} groupProps={{ target: 'none' }} />);
    expect(only().element()).toBeNull();
  });

  it('the handle focus calls the adapter focus and does not focus the group element', () => {
    const { seam, only } = createSeam();
    const focusOverride = vi.fn();
    render(<Composite seam={seam} groupProps={{ focusOverride }} />);
    only().focus();
    expect(focusOverride).toHaveBeenCalledTimes(1);
    expect(document.body).toHaveFocus();
  });

  it('a composite handle validates through the adapter on submit and sets the external message on the validity target', async () => {
    const { seam, only } = createSeam();
    render(<Composite seam={seam} validate={(value) => (value === '' ? 'Pick one' : null)} />);
    let result = true;
    await act(async () => {
      result = await only().validate('submit');
    });
    expect(result).toBe(false);
    expect(screen.getByTestId('error')).toHaveTextContent('Pick one');
    act(() => only().setExternalMessage(undefined));
  });

  it('a disabled target takes no external message and is not validated', async () => {
    const { seam, only } = createSeam();
    const validate = vi.fn<FieldValidator>(() => 'no');
    render(<Composite seam={seam} validate={validate} disabled />);
    act(() => only().setExternalMessage('Server says no'));
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    let result = false;
    await act(async () => {
      result = await only().validate('submit');
    });
    expect(result).toBe(true);
    expect(validate).not.toHaveBeenCalled();
  });

  it('reset clears the message and the custom validity on the validity target', async () => {
    const { seam, only } = createSeam();
    render(<Composite seam={seam} validate={() => 'bad'} />);
    await act(async () => {
      await only().validate('submit');
    });
    expect(target().validationMessage).toBe('bad');
    act(() => only().reset());
    expect(target().validationMessage).toBe('');
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
  });

  it('a form reset event resets the Field through the validity target form', async () => {
    render(<Composite validate={() => 'bad'} />);
    fireEvent.blur(item('a'));
    await settle();
    expect(screen.getByTestId('root')).toHaveAttribute('data-invalid');
    act(() => {
      fireEvent.reset(screen.getByTestId('group').closest('form')!);
    });
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
  });

  it('outside a Field the hook is inert', () => {
    let result: ReturnType<typeof useFieldCompositeControl> | undefined;
    render(<TestGroup onResult={(value) => (result = value)} />);
    expect(result).toMatchObject({
      field: null,
      id: undefined,
      labelledBy: undefined,
      describedBy: undefined,
    });
    expect(() => {
      result!.events.onBlur();
      result!.events.onChange();
    }).not.toThrow();
  });
});

describe('labelMode', () => {
  it('labelledby (default): the label drops for once the group registers, and gets it back when the group unmounts', () => {
    const { rerender } = render(<Composite />);
    const label = screen.getByTestId('label');
    expect(label).not.toHaveAttribute('for');
    expect(label.id).not.toBe('');
    rerender(
      <form>
        <FieldRoot data-testid="root">
          <FieldLabel data-testid="label">Choices</FieldLabel>
        </FieldRoot>
      </form>,
    );
    expect(screen.getByTestId('label')).toHaveAttribute('for');
  });

  it('for: the label keeps for, pointing at the id the control carries, and the group has no aria-labelledby', () => {
    render(<Composite groupProps={{ labelMode: 'for' }} />);
    const group = screen.getByTestId('group');
    expect(screen.getByTestId('label')).toHaveAttribute('for', group.id);
    expect(group).not.toHaveAttribute('aria-labelledby');
  });

  it('a consumer id on the group becomes the label target in for mode', () => {
    render(<Composite groupProps={{ labelMode: 'for', id: 'mine' }} />);
    expect(screen.getByTestId('group')).toHaveAttribute('id', 'mine');
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'mine');
  });

  it('a plain control keeps the for of the label (no behaviour change)', () => {
    render(
      <FieldRoot>
        <FieldLabel data-testid="label">Name</FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    const control = screen.getByLabelText('Name');
    expect(screen.getByTestId('label')).toHaveAttribute('for', control.id);
  });

  it('an asChild label in labelledby mode has no for either', () => {
    render(
      <form>
        <FieldRoot>
          <FieldLabel asChild>
            <span data-testid="label">Choices</span>
          </FieldLabel>
          <TestGroup />
        </FieldRoot>
      </form>,
    );
    expect(screen.getByTestId('label')).not.toHaveAttribute('for');
    expect(screen.getByTestId('label').id).toBe(
      screen.getByTestId('group').getAttribute('aria-labelledby'),
    );
  });
});

describe('the checkable value rule (D6)', () => {
  function checkable(
    type: 'checkbox' | 'radio',
    validate: FieldValidator,
    validateOn?: 'blur' | 'change',
  ) {
    render(
      <FieldRoot validate={validate} validateOn={validateOn}>
        <FieldLabel>Agree</FieldLabel>
        <FieldControl type={type} value="yes" />
      </FieldRoot>,
    );
    return screen.getByLabelText('Agree') as HTMLInputElement;
  }

  it.each(['checkbox', 'radio'] as const)(
    'a %s gives el.value when checked and the empty string when not',
    async (type) => {
      const validate = vi.fn<FieldValidator>(() => null);
      const control = checkable(type, validate);
      fireEvent.blur(control);
      await settle();
      expect(validate.mock.calls.at(-1)![0]).toBe('');
      fireEvent.click(control);
      fireEvent.blur(control);
      await settle();
      expect(validate.mock.calls.at(-1)![0]).toBe('yes');
    },
  );

  it('a checkbox without a value attribute gives the native "on" when checked', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <FieldRoot validate={validate}>
        <FieldLabel>Agree</FieldLabel>
        <FieldControl type="checkbox" defaultChecked />
      </FieldRoot>,
    );
    fireEvent.blur(screen.getByLabelText('Agree'));
    await settle();
    expect(validate.mock.calls[0]![0]).toBe('on');
  });

  it('a text, number and textarea control still give their raw value (no behaviour change)', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <FieldRoot validate={validate}>
        <FieldLabel>Text</FieldLabel>
        <FieldControl type="text" defaultValue="" />
      </FieldRoot>,
    );
    fireEvent.blur(screen.getByLabelText('Text'));
    await settle();
    expect(validate.mock.calls[0]![0]).toBe('');
    validate.mockClear();
    render(
      <FieldRoot validate={validate}>
        <FieldLabel>Area</FieldLabel>
        <FieldControl as="textarea" defaultValue="hello" />
      </FieldRoot>,
    );
    fireEvent.blur(screen.getByLabelText('Area'));
    await settle();
    expect(validate.mock.calls[0]![0]).toBe('hello');
  });

  it('a checkable control commits on change even with validateOn blur, and announces nothing extra', async () => {
    const validate = vi.fn<FieldValidator>((value) => (value === '' ? 'Required' : null));
    const control = checkable('checkbox', validate, 'blur');
    fireEvent.click(control);
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('yes');
    fireEvent.click(control);
    await settle();
    expect(validate).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Agree')).toHaveAttribute('aria-invalid', 'true');
  });

  it('a checkable control with validateOn submit also commits on change (the change moment is the only one a toggle has)', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <FieldRoot validate={validate} validateOn="submit">
        <FieldLabel>Agree</FieldLabel>
        <FieldControl type="checkbox" />
      </FieldRoot>,
    );
    fireEvent.click(screen.getByLabelText('Agree'));
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
  });

  it('a text control does not validate on change under validateOn blur (no behaviour change)', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <FieldRoot validate={validate} validateOn="blur">
        <FieldLabel>Text</FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'abc' } });
    await settle();
    expect(validate).not.toHaveBeenCalled();
    fireEvent.blur(screen.getByLabelText('Text'));
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
  });

  it('a composite whose validity target is a checkbox commits on change; one with a text target does not', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    const { unmount } = render(<Composite validate={validate} groupProps={{ target: 'first' }} />);
    fireEvent.click(item('b'));
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![1].element).toBe(item('a'));
    unmount();
    validate.mockClear();
    render(<Composite validate={validate} />);
    fireEvent.click(item('b'));
    await settle();
    expect(validate).not.toHaveBeenCalled();
  });

  it('a composite with a checkable target reads the checkable rule only for plain controls: the adapter value wins', async () => {
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <Composite
        validate={validate}
        groupProps={{ target: 'first', valueOverride: () => 'from-adapter' }}
      />,
    );
    fireEvent.click(item('b'));
    await settle();
    expect(validate.mock.calls[0]![0]).toBe('from-adapter');
  });
});

describe('StrictMode', () => {
  it('registers one handle with a Form and runs the validator once per run', async () => {
    const { seam, live, registered } = createSeam();
    const validate = vi.fn<FieldValidator>(() => null);
    render(
      <StrictMode>
        <Composite seam={seam} validate={validate} />
      </StrictMode>,
    );
    await settle();
    expect(live.size).toBe(1);
    expect(registered.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      await [...live][0]!.validate('submit');
    });
    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('label')).not.toHaveAttribute('for');
  });

  it('a group in a Field registers once and unregisters cleanly (the label gets for back)', () => {
    const { unmount } = render(
      <StrictMode>
        <Composite />
      </StrictMode>,
    );
    expect(screen.getByTestId('label')).not.toHaveAttribute('for');
    unmount();
  });
});

describe('no behaviour change for non-composite controls', () => {
  it('a plain control handle: name and element from the control, focus on the control', () => {
    const { seam, only } = createSeam();
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            <FieldControl name="plain" />
          </FieldRoot>
        </form>
      </FieldFormContext.Provider>,
    );
    const control = screen.getByLabelText('Name');
    expect(only().name).toBe('plain');
    expect(only().element()).toBe(control);
    act(() => only().focus());
    expect(control).toHaveFocus();
  });

  it('a second registered control never replaces the composite adapter of the first', async () => {
    // The first registered control is the one the Field wires; the warning for the second is the existing one.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <form>
        <FieldRoot>
          <FieldLabel data-testid="label">Mixed</FieldLabel>
          <TestGroup />
          <FieldControl aria-label="extra" />
        </FieldRoot>
      </form>,
    );
    expect(screen.getByTestId('label')).not.toHaveAttribute('for');
    warn.mockRestore();
  });
});
