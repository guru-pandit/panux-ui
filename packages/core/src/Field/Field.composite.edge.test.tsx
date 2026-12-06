import { act, render, screen } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  FieldsetRoot,
  useFieldCompositeControl,
  type FieldFormSeam,
  type FieldHandle,
  type FieldValidator,
} from './Field';
import { TestGroup, type TestGroupProps } from './compositeTestUtils';

/** A stand-in Form that records the live handles, as a Form does. */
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
  return { seam, live, only: () => [...live][0] as FieldHandle };
}

function Composite({
  groupProps,
  seam,
  validate,
  fieldsetDisabled,
}: {
  groupProps?: TestGroupProps;
  seam?: FieldFormSeam;
  validate?: FieldValidator;
  fieldsetDisabled?: boolean;
}) {
  const field = (
    <FieldRoot validate={validate} data-testid="root">
      <FieldLabel data-testid="label">Choices</FieldLabel>
      <FieldError data-testid="error" />
      <TestGroup {...groupProps} />
    </FieldRoot>
  );
  const wrapped =
    fieldsetDisabled === undefined ? (
      field
    ) : (
      <FieldsetRoot disabled={fieldsetDisabled}>{field}</FieldsetRoot>
    );
  return seam ? (
    <FieldFormContext.Provider value={seam}>
      <form>{wrapped}</form>
    </FieldFormContext.Provider>
  ) : (
    <form>{wrapped}</form>
  );
}

describe('useFieldCompositeControl: adapter identity and lifetime', () => {
  it('a labelMode change re-registers the control: the label follows for in both directions', () => {
    const { rerender } = render(<Composite groupProps={{ labelMode: 'labelledby' }} />);
    expect(screen.getByTestId('label')).not.toHaveAttribute('for');
    rerender(<Composite groupProps={{ labelMode: 'for' }} />);
    const group = screen.getByTestId('group');
    expect(screen.getByTestId('label')).toHaveAttribute('for', group.id);
    expect(group).not.toHaveAttribute('aria-labelledby');
    rerender(<Composite groupProps={{ labelMode: 'labelledby' }} />);
    expect(screen.getByTestId('label')).not.toHaveAttribute('for');
    expect(screen.getByTestId('group')).toHaveAttribute(
      'aria-labelledby',
      screen.getByTestId('label').id,
    );
  });

  it('a labelMode change keeps exactly one live handle in the Form (the old registration is released)', () => {
    const { seam, live } = createSeam();
    const { rerender } = render(<Composite seam={seam} groupProps={{ labelMode: 'labelledby' }} />);
    expect(live.size).toBe(1);
    rerender(<Composite seam={seam} groupProps={{ labelMode: 'for' }} />);
    expect(live.size).toBe(1);
  });

  it('a consumer id change after mount moves the label target and keeps one handle', () => {
    const { seam, live } = createSeam();
    const { rerender } = render(
      <Composite seam={seam} groupProps={{ labelMode: 'for', id: 'one' }} />,
    );
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'one');
    rerender(<Composite seam={seam} groupProps={{ labelMode: 'for', id: 'two' }} />);
    expect(screen.getByTestId('group')).toHaveAttribute('id', 'two');
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'two');
    expect(live.size).toBe(1);
  });

  it('the latest callbacks are the ones the Field reads', () => {
    const { seam, only } = createSeam();
    const { rerender } = render(
      <Composite seam={seam} groupProps={{ nameOverride: () => 'before' }} />,
    );
    expect(only().name).toBe('before');
    rerender(<Composite seam={seam} groupProps={{ nameOverride: () => 'after' }} />);
    expect(only().name).toBe('after');
  });

  it('an element ref that never attaches registers nothing and does not throw', () => {
    function Detached(): ReactNode {
      const ref = useRef<HTMLElement | null>(null);
      useFieldCompositeControl({
        elementRef: ref,
        value: () => '',
        validityTarget: () => null,
        focus: () => {},
        name: () => 'x',
      });
      return null;
    }
    const { seam, live } = createSeam();
    render(
      <FieldFormContext.Provider value={seam}>
        <form>
          <FieldRoot>
            <FieldLabel data-testid="label">Detached</FieldLabel>
            <Detached />
          </FieldRoot>
        </form>
      </FieldFormContext.Provider>,
    );
    expect(live.size).toBe(0);
    // Nothing registered, so the label keeps its first-render default.
    expect(screen.getByTestId('label')).toHaveAttribute('for');
  });

  it('a group with zero items registers but has no validity target: the validator does not run and the handle reports valid', async () => {
    // Pins current behaviour: the validator context needs an `element`, so a group with nothing mounted cannot be validated.
    const { seam, only } = createSeam();
    const validate = vi.fn<FieldValidator>(() => 'at least one');
    render(
      <Composite seam={seam} validate={validate} groupProps={{ items: [], target: 'first' }} />,
    );
    expect(only().element()).toBeNull();
    let ok = false;
    await act(async () => {
      ok = await only().validate('submit');
    });
    expect(ok).toBe(true);
    expect(validate).not.toHaveBeenCalled();
    expect(() => act(() => only().focus())).not.toThrow();
  });

  it('items added after mount are read at validation time, items removed are gone', async () => {
    const { seam, only } = createSeam();
    const validate = vi.fn<FieldValidator>(() => null);
    const { rerender } = render(
      <Composite
        seam={seam}
        validate={validate}
        groupProps={{ items: ['a'], defaultChecked: ['a', 'b'] }}
      />,
    );
    rerender(
      <Composite
        seam={seam}
        validate={validate}
        groupProps={{ items: ['a', 'b'], defaultChecked: ['a', 'b'] }}
      />,
    );
    await act(async () => {
      await only().validate('submit');
    });
    expect(validate.mock.calls.at(-1)![1].values).toEqual(['a', 'b']);
    expect(screen.getByLabelText('b')).toBeInTheDocument();
  });

  it('a nested disabled Fieldset disables the group target: no validation, no external message', async () => {
    const { seam, only } = createSeam();
    const validate = vi.fn<FieldValidator>(() => 'no');
    render(<Composite seam={seam} validate={validate} fieldsetDisabled />);
    // The test group derives disabled from the Field; the Fieldset must reach the Field state.
    act(() => only().setExternalMessage('server'));
    let ok = false;
    await act(async () => {
      ok = await only().validate('submit');
    });
    expect(ok).toBe(true);
    expect(validate).not.toHaveBeenCalled();
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled');
  });
});
