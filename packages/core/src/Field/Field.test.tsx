import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetRoot,
  useFieldContext,
} from './Field';
import { silenceConsoleError } from './fieldTestUtils';

function Basic({ children }: { children?: ReactNode }) {
  return (
    <FieldRoot data-testid="root">
      <FieldLabel>Email</FieldLabel>
      <FieldDescription>We never share it.</FieldDescription>
      <FieldControl />
      {children}
    </FieldRoot>
  );
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field wiring (%s)', (_name, wrap) => {
  describe('ids and labelling', () => {
    it('ties the label to the control with for and id', () => {
      render(wrap(<Basic />));
      const input = screen.getByRole('textbox');
      const label = screen.getByText('Email');
      expect(label.tagName).toBe('LABEL');
      expect(input.id).toBeTruthy();
      expect(label).toHaveAttribute('for', input.id);
      expect(screen.getByRole('textbox', { name: 'Email' })).toBe(input);
    });

    it('gives every part its own derived id', () => {
      render(wrap(<Basic />));
      const label = screen.getByText('Email');
      const description = screen.getByText('We never share it.');
      const input = screen.getByRole('textbox');
      const ids = [label.id, description.id, input.id];
      expect(new Set(ids).size).toBe(3);
      expect(label.id).toMatch(/-label$/);
      expect(description.id).toMatch(/-description$/);
      expect(input.id).toMatch(/-control$/);
    });

    it('two fields never share ids', () => {
      render(
        wrap(
          <>
            <Basic />
            <Basic />
          </>,
        ),
      );
      const [a, b] = screen.getAllByRole('textbox');
      expect(a?.id).not.toBe(b?.id);
    });

    it('honours a consumer id on the control and the label for follows', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Name</FieldLabel>
            <FieldControl id="mine" />
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input.id).toBe('mine');
      expect(screen.getByText('Name')).toHaveAttribute('for', 'mine');
      expect(screen.getByRole('textbox', { name: 'Name' })).toBe(input);
    });

    it('a native label gives the control no aria-labelledby', () => {
      render(wrap(<Basic />));
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-labelledby');
    });

    it('a non-label asChild Label gives the control aria-labelledby, and the name still resolves', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel asChild>
              <span>Nickname</span>
            </FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      const label = screen.getByText('Nickname');
      expect(label.tagName).toBe('SPAN');
      expect(input).toHaveAttribute('aria-labelledby', label.id);
      expect(screen.getByRole('textbox', { name: 'Nickname' })).toBe(input);
    });

    it('keeps the consumer aria-labelledby first when a non-label Label adds its own', () => {
      render(
        wrap(
          <>
            <span id="extra">Extra</span>
            <FieldRoot>
              <FieldLabel asChild>
                <span>Nickname</span>
              </FieldLabel>
              <FieldControl aria-labelledby="extra" />
            </FieldRoot>
          </>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input.getAttribute('aria-labelledby')).toBe(
        `extra ${screen.getByText('Nickname').id}`,
      );
    });

    it('an asChild label that is a real <label> keeps the native for', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel asChild>
              <label className="x">Real</label>
            </FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(screen.getByText('Real')).toHaveAttribute('for', input.id);
      expect(input).not.toHaveAttribute('aria-labelledby');
    });
  });

  describe('aria-describedby', () => {
    it('lists the description after hydration-free mount (client render registers in the layout effect)', () => {
      render(wrap(<Basic />));
      expect(screen.getByRole('textbox')).toHaveAttribute(
        'aria-describedby',
        screen.getByText('We never share it.').id,
      );
    });

    it('is absent with no description and no error', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Plain</FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
    });

    it('orders consumer ids, then description, then error', () => {
      render(
        wrap(
          <FieldRoot invalid>
            <FieldLabel>Email</FieldLabel>
            <FieldDescription>Help</FieldDescription>
            <FieldError>Bad</FieldError>
            <FieldControl aria-describedby="mine other" />
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input.getAttribute('aria-describedby')).toBe(
        `mine other ${screen.getByText('Help').id} ${screen.getByText('Bad').id}`,
      );
    });

    it('drops the error id when the field is valid', () => {
      render(
        wrap(
          <FieldRoot invalid={false}>
            <FieldLabel>Email</FieldLabel>
            <FieldDescription>Help</FieldDescription>
            <FieldError>Bad</FieldError>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute(
        'aria-describedby',
        screen.getByText('Help').id,
      );
      expect(screen.queryByText('Bad')).toBeNull();
    });

    it('renders the Error only while invalid', () => {
      const { rerender } = render(
        wrap(
          <FieldRoot invalid>
            <FieldLabel>Email</FieldLabel>
            <FieldError>Bad</FieldError>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(screen.getByText('Bad')).toBeInTheDocument();
      rerender(
        wrap(
          <FieldRoot invalid={false}>
            <FieldLabel>Email</FieldLabel>
            <FieldError>Bad</FieldError>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(screen.queryByText('Bad')).toBeNull();
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
    });

    it('the Error is not a live region', () => {
      render(
        wrap(
          <FieldRoot invalid>
            <FieldLabel>Email</FieldLabel>
            <FieldError>Bad</FieldError>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const error = screen.getByText('Bad');
      expect(error).not.toHaveAttribute('role');
      expect(error).not.toHaveAttribute('aria-live');
    });
  });

  describe('attributes', () => {
    it('sets data-invalid and aria-invalid together when invalid, and neither otherwise', () => {
      const { rerender } = render(
        wrap(
          <FieldRoot invalid data-testid="root">
            <FieldLabel>E</FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('data-invalid');
      expect(screen.getByTestId('root')).toHaveAttribute('data-invalid');
      rerender(
        wrap(
          <FieldRoot invalid={false} data-testid="root">
            <FieldLabel>E</FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(input).not.toHaveAttribute('data-invalid');
    });

    it('a consumer aria-invalid passes through only while not invalid', () => {
      const { rerender } = render(
        wrap(
          <FieldRoot invalid={false}>
            <FieldLabel>E</FieldLabel>
            <FieldControl aria-invalid="grammar" />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'grammar');
      rerender(
        wrap(
          <FieldRoot invalid>
            <FieldLabel>E</FieldLabel>
            <FieldControl aria-invalid="grammar" />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('removes a stray consumer data-invalid that the state does not back', () => {
      render(wrap(<FieldControl aria-label="x" data-invalid="" data-disabled="" />));
      const input = screen.getByRole('textbox');
      expect(input).not.toHaveAttribute('data-invalid');
      expect(input).not.toHaveAttribute('data-disabled');
    });

    it('ORs invalid from the control and the Field', () => {
      render(wrap(<FieldControl aria-label="own" invalid />));
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('ORs disabled from the control, the Field and the Fieldset, always setting the native attribute', () => {
      const { rerender } = render(
        wrap(
          <FieldRoot>
            <FieldLabel>E</FieldLabel>
            <FieldControl disabled />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toBeDisabled();
      expect(screen.getByRole('textbox')).toHaveAttribute('data-disabled');
      rerender(
        wrap(
          <FieldRoot disabled>
            <FieldLabel>E</FieldLabel>
            <FieldControl />
          </FieldRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toBeDisabled();
      rerender(
        wrap(
          <FieldsetRoot disabled>
            <FieldRoot>
              <FieldLabel>E</FieldLabel>
              <FieldControl />
            </FieldRoot>
          </FieldsetRoot>,
        ),
      );
      expect(screen.getByRole('textbox')).toBeDisabled();
      expect(screen.getByRole('textbox')).toHaveAttribute('data-disabled');
    });

    it('ORs required and readOnly and always sets the native attributes', () => {
      render(
        wrap(
          <>
            <FieldRoot required>
              <FieldLabel>R</FieldLabel>
              <FieldControl />
            </FieldRoot>
            <FieldRoot readOnly>
              <FieldLabel>O</FieldLabel>
              <FieldControl />
            </FieldRoot>
            <FieldControl aria-label="own" required readOnly />
          </>,
        ),
      );
      const [required, readOnly, own] = screen.getAllByRole('textbox') as HTMLInputElement[];
      expect(required).toBeRequired();
      expect(required).toHaveAttribute('data-required');
      expect(readOnly?.readOnly).toBe(true);
      expect(readOnly).toHaveAttribute('data-readonly');
      expect(own?.required).toBe(true);
      expect(own?.readOnly).toBe(true);
    });

    it('standalone and in a Field the control emits the same state attributes', () => {
      const attrs = (el: HTMLElement) =>
        [...el.attributes]
          .map((a) => a.name)
          .filter(
            (name) =>
              name.startsWith('data-') ||
              name.startsWith('aria-') ||
              ['required', 'disabled', 'readonly'].includes(name),
          )
          .sort();
      render(
        wrap(
          <>
            <FieldControl
              aria-label="alone"
              invalid
              required
              disabled
              readOnly
              data-testid="alone"
            />
            <FieldRoot invalid required disabled readOnly>
              <FieldLabel>L</FieldLabel>
              <FieldControl data-testid="inside" />
            </FieldRoot>
          </>,
        ),
      );
      const alone = attrs(screen.getByTestId('alone')).filter(
        (n) => n !== 'aria-label' && n !== 'data-testid',
      );
      const inside = attrs(screen.getByTestId('inside')).filter((n) => n !== 'data-testid');
      expect(inside).toEqual(alone);
    });

    it('renders a textarea with as="textarea"', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Notes</FieldLabel>
            <FieldControl as="textarea" rows={3} />
          </FieldRoot>,
        ),
      );
      const box = screen.getByRole('textbox', { name: 'Notes' });
      expect(box.tagName).toBe('TEXTAREA');
      expect(box).toHaveAttribute('rows', '3');
    });

    it('spreads DOM props on the control and on every part', () => {
      render(
        wrap(
          <FieldRoot data-testid="root" className="r">
            <FieldLabel data-x="label" className="l">
              L
            </FieldLabel>
            <FieldDescription data-x="desc">D</FieldDescription>
            <FieldControl data-x="control" name="email" maxLength={5} />
          </FieldRoot>,
        ),
      );
      expect(screen.getByTestId('root')).toHaveClass('r');
      expect(screen.getByText('L')).toHaveAttribute('data-x', 'label');
      expect(screen.getByText('D')).toHaveAttribute('data-x', 'desc');
      expect(screen.getByRole('textbox')).toHaveAttribute('name', 'email');
      expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '5');
    });
  });

  describe('native value passthrough', () => {
    it('calls onValueChange with the value and the event, and onChange too', async () => {
      const onValueChange = vi.fn();
      const onChange = vi.fn();
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>E</FieldLabel>
            <FieldControl onValueChange={onValueChange} onChange={onChange} />
          </FieldRoot>,
        ),
      );
      await userEvent.type(screen.getByRole('textbox'), 'ab');
      expect(onValueChange).toHaveBeenCalledTimes(2);
      expect(onValueChange.mock.calls[1]?.[0]).toBe('ab');
      expect(onValueChange.mock.calls[1]?.[1]).toHaveProperty('type', 'change');
      expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('does not mirror the value: defaultValue stays native and a form reset restores it', () => {
      render(
        wrap(
          <form data-testid="form">
            <FieldControl aria-label="n" defaultValue="start" />
          </form>,
        ),
      );
      const input = screen.getByRole('textbox') as HTMLInputElement;
      fireEvent.change(input, { target: { value: 'changed' } });
      expect(input.value).toBe('changed');
      (screen.getByTestId('form') as HTMLFormElement).reset();
      expect(input.value).toBe('start');
    });

    it('standalone, calls onValueChange without any Field', async () => {
      const onValueChange = vi.fn();
      render(wrap(<FieldControl aria-label="s" onValueChange={onValueChange} />));
      await userEvent.type(screen.getByRole('textbox'), 'x');
      expect(onValueChange).toHaveBeenCalledWith('x', expect.anything());
    });

    it('runs the consumer onBlur', async () => {
      const onBlur = vi.fn();
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>E</FieldLabel>
            <FieldControl onBlur={onBlur} />
          </FieldRoot>,
        ),
      );
      await userEvent.click(screen.getByRole('textbox'));
      await userEvent.tab();
      expect(onBlur).toHaveBeenCalledTimes(1);
    });
  });

  describe('compound misuse', () => {
    it.each([
      ['Field.Label', () => <FieldLabel>x</FieldLabel>],
      ['Field.Description', () => <FieldDescription>x</FieldDescription>],
      ['Field.Error', () => <FieldError>x</FieldError>],
    ])('%s outside Field.Root throws a clear invariant', (part, ui) => {
      silenceConsoleError(() => {
        expect(() => render(wrap(ui()))).toThrow(`${part} must be rendered inside Field.Root`);
      });
    });

    it('FieldControl outside a Field is standalone and does not throw', () => {
      render(wrap(<FieldControl aria-label="alone" />));
      expect(screen.getByRole('textbox', { name: 'alone' })).toBeInTheDocument();
    });

    it('useFieldContext is null outside a Field and never throws', () => {
      let seen: unknown = 'unset';
      function Probe() {
        seen = useFieldContext();
        return null;
      }
      render(wrap(<Probe />));
      expect(seen).toBeNull();
    });

    it('useFieldContext inside a Field returns the context with the ids and flags', () => {
      let seen: ReturnType<typeof useFieldContext> = null;
      function Probe() {
        seen = useFieldContext();
        return null;
      }
      render(
        wrap(
          <FieldRoot required>
            <Probe />
          </FieldRoot>,
        ),
      );
      expect(seen).not.toBeNull();
      expect(seen!.required).toBe(true);
      expect(seen!.ids.control).toMatch(/-control$/);
    });

    it('a nested Root wins for its own parts', () => {
      render(
        wrap(
          <FieldRoot>
            <FieldLabel>Outer</FieldLabel>
            <FieldControl />
            <FieldRoot>
              <FieldLabel>Inner</FieldLabel>
              <FieldControl />
            </FieldRoot>
          </FieldRoot>,
        ),
      );
      const outer = screen.getByRole('textbox', { name: 'Outer' });
      const inner = screen.getByRole('textbox', { name: 'Inner' });
      expect(outer).not.toBe(inner);
      expect(screen.getByText('Inner')).toHaveAttribute('for', inner.id);
      expect(screen.getByText('Outer')).toHaveAttribute('for', outer.id);
    });
  });

  describe('asChild and refs', () => {
    it('forwards a ref on every part', () => {
      const root = createRef<HTMLDivElement>();
      const label = createRef<HTMLLabelElement>();
      const description = createRef<HTMLDivElement>();
      const error = createRef<HTMLDivElement>();
      const control = createRef<HTMLInputElement | HTMLTextAreaElement>();
      render(
        wrap(
          <FieldRoot ref={root} invalid>
            <FieldLabel ref={label}>L</FieldLabel>
            <FieldDescription ref={description}>D</FieldDescription>
            <FieldError ref={error}>E</FieldError>
            <FieldControl ref={control} />
          </FieldRoot>,
        ),
      );
      expect(root.current).toBeInstanceOf(HTMLDivElement);
      expect(label.current).toBeInstanceOf(HTMLLabelElement);
      expect(description.current).toBeInstanceOf(HTMLDivElement);
      expect(error.current).toBeInstanceOf(HTMLDivElement);
      expect(control.current).toBeInstanceOf(HTMLInputElement);
    });

    it('forwards a ref to a textarea control', () => {
      const control = createRef<HTMLInputElement | HTMLTextAreaElement>();
      render(wrap(<FieldControl as="textarea" aria-label="t" ref={control} />));
      expect(control.current).toBeInstanceOf(HTMLTextAreaElement);
    });

    it('renders every part onto its asChild child, keeping the child ref and props', () => {
      const childRef = createRef<HTMLElement>();
      const parentRef = createRef<HTMLDivElement>();
      render(
        wrap(
          <FieldRoot asChild ref={parentRef} invalid>
            <section data-testid="root" data-own="1">
              <FieldLabel asChild>
                <label data-testid="label">L</label>
              </FieldLabel>
              <FieldDescription asChild>
                <p data-testid="description">D</p>
              </FieldDescription>
              <FieldError asChild>
                <p data-testid="error">E</p>
              </FieldError>
              <FieldControl asChild ref={childRef as never}>
                <input data-testid="control" />
              </FieldControl>
            </section>
          </FieldRoot>,
        ),
      );
      expect(screen.getByTestId('root').tagName).toBe('SECTION');
      expect(screen.getByTestId('root')).toHaveAttribute('data-own', '1');
      expect(screen.getByTestId('root')).toHaveAttribute('data-invalid');
      expect(parentRef.current).toBe(screen.getByTestId('root'));
      expect(screen.getByTestId('label').tagName).toBe('LABEL');
      expect(screen.getByTestId('description').tagName).toBe('P');
      expect(screen.getByTestId('error').tagName).toBe('P');
      const control = screen.getByTestId('control');
      expect(childRef.current).toBe(control);
      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(control).toHaveAttribute(
        'aria-describedby',
        `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
      );
    });
  });
});

describe('Field validity-free sanity', () => {
  it('data-validating is absent on a plain field', () => {
    render(<Basic />);
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-validating');
  });
});
