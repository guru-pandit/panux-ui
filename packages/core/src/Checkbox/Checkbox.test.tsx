import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, startTransition, useState, type ReactNode } from 'react';
import { requestFormReset } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { FieldRoot, FieldsetLegend, FieldsetRoot } from '../Field/Field';
import {
  CheckboxControl,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
  useCheckboxContext,
} from './Checkbox';
import { CheckboxFixture, settle, silenceConsoleError, tick } from './toggleTestUtils';

const input = () => screen.getByTestId('input') as HTMLInputElement;

function Controlled({ onChange }: { onChange?: (checked: boolean) => void }) {
  const [checked, setChecked] = useState<boolean | 'indeterminate'>('indeterminate');
  return (
    <CheckboxFixture
      checked={checked}
      onCheckedChange={(next) => {
        onChange?.(next);
        setChecked(next);
      }}
    />
  );
}

describe('Checkbox: the native input and its state', () => {
  it('renders a native checkbox input, an aria-hidden control and indicator, and a label for it', () => {
    render(<CheckboxFixture />);
    expect(input().tagName).toBe('INPUT');
    expect(input().type).toBe('checkbox');
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('indicator')).toHaveAttribute('aria-hidden', 'true');
    const label = screen.getByTestId('label');
    expect(label.tagName).toBe('LABEL');
    expect(label).toHaveAttribute('for', input().id);
    expect(screen.getByRole('checkbox', { name: 'Accept' })).toBe(input());
  });

  it('is unchecked by default and follows defaultChecked', () => {
    const { unmount } = render(<CheckboxFixture />);
    expect(input().checked).toBe(false);
    unmount();
    render(<CheckboxFixture defaultChecked />);
    expect(input().checked).toBe(true);
  });

  it('uncontrolled: a click toggles and onCheckedChange gets a boolean each time', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxFixture onCheckedChange={onCheckedChange} />);
    await user.click(input());
    expect(input().checked).toBe(true);
    await user.click(input());
    expect(input().checked).toBe(false);
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it('a click on the label toggles the input', async () => {
    const user = userEvent.setup();
    render(<CheckboxFixture />);
    await user.click(screen.getByTestId('label'));
    expect(input().checked).toBe(true);
  });

  it('Space on the focused input toggles it', async () => {
    const user = userEvent.setup();
    render(<CheckboxFixture />);
    await user.tab();
    expect(input()).toHaveFocus();
    await user.keyboard(' ');
    expect(input().checked).toBe(true);
  });

  it('controlled: the displayed state follows the prop, and a consumer that ignores the change keeps it', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(
      <CheckboxFixture checked={false} onCheckedChange={onCheckedChange} />,
    );
    await user.click(input());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(input().checked).toBe(false);
    rerender(<CheckboxFixture checked onCheckedChange={onCheckedChange} />);
    expect(input().checked).toBe(true);
    expect(screen.getByTestId('root')).toHaveAttribute('data-checked');
  });

  it('exposes data-checked and data-indeterminate as presence attributes on every part, never "true" or "false"', () => {
    const { rerender } = render(<CheckboxFixture checked />);
    for (const id of ['root', 'input', 'control', 'indicator', 'label']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-checked', '');
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-indeterminate');
    }
    rerender(<CheckboxFixture checked={false} />);
    for (const id of ['root', 'input', 'control', 'indicator', 'label']) {
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-checked');
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-indeterminate');
    }
    rerender(<CheckboxFixture checked="indeterminate" />);
    for (const id of ['root', 'input', 'control', 'indicator', 'label']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-indeterminate', '');
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-checked');
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-state');
    }
  });

  it('a consumer data-checked, data-indeterminate and data-invalid on a part is replaced by the component', () => {
    render(
      <CheckboxRoot data-checked="x" data-invalid="y">
        <CheckboxInput data-testid="input" data-checked="x" data-indeterminate="x" />
        <CheckboxControl data-testid="control" data-checked="x" />
      </CheckboxRoot>,
    );
    expect(screen.getByTestId('input')).not.toHaveAttribute('data-checked');
    expect(screen.getByTestId('input')).not.toHaveAttribute('data-indeterminate');
    expect(screen.getByTestId('control')).not.toHaveAttribute('data-checked');
    expect(document.querySelector('[data-invalid]')).toBeNull();
  });
});

describe('Checkbox: the indeterminate state', () => {
  it('sets the native indeterminate property, and no aria-checked', () => {
    render(<CheckboxFixture checked="indeterminate" />);
    expect(input().indeterminate).toBe(true);
    expect(input().checked).toBe(false);
    expect(input()).not.toHaveAttribute('aria-checked');
  });

  it('follows defaultChecked indeterminate when uncontrolled', () => {
    render(<CheckboxFixture defaultChecked="indeterminate" />);
    expect(input().indeterminate).toBe(true);
  });

  it('a click from indeterminate goes to checked, reports true and clears the property', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    expect(input().indeterminate).toBe(true);
    await user.click(input());
    expect(onChange.mock.calls).toEqual([[true]]);
    expect(input().checked).toBe(true);
    expect(input().indeterminate).toBe(false);
    await user.click(input());
    expect(onChange.mock.calls).toEqual([[true], [false]]);
    expect(input().checked).toBe(false);
    expect(input().indeterminate).toBe(false);
  });

  it('uncontrolled: indeterminate -> checked -> unchecked, and onCheckedChange never receives the string', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxFixture defaultChecked="indeterminate" onCheckedChange={onCheckedChange} />);
    await user.click(input());
    await user.click(input());
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
    expect(input().indeterminate).toBe(false);
  });

  it('a controlled consumer that ignores the change keeps the property indeterminate', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxFixture checked="indeterminate" onCheckedChange={onCheckedChange} />);
    await user.click(input());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(input().indeterminate).toBe(true);
    expect(input().checked).toBe(false);
    expect(screen.getByTestId('root')).toHaveAttribute('data-indeterminate');
  });

  it('indeterminate submits as unchecked (nothing in the FormData)', () => {
    render(
      <form data-testid="form">
        <CheckboxFixture name="agree" checked="indeterminate" onCheckedChange={() => {}} />
      </form>,
    );
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).has('agree')).toBe(false);
  });
});

describe('Checkbox: the form', () => {
  const data = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

  it('submits the default value "on" when checked and nothing when unchecked', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <CheckboxFixture name="agree" />
      </form>,
    );
    expect(data().has('agree')).toBe(false);
    await user.click(input());
    expect(data().get('agree')).toBe('on');
  });

  it('submits the value prop when checked', () => {
    render(
      <form data-testid="form">
        <CheckboxFixture name="plan" value="pro" defaultChecked />
      </form>,
    );
    expect(data().get('plan')).toBe('pro');
  });

  it('a required checkbox is natively invalid until checked, and blocks a native submit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form data-testid="form" onSubmit={onSubmit}>
        <CheckboxFixture name="terms" required />
        <button type="submit">Send</button>
      </form>,
    );
    expect(input()).toBeRequired();
    expect(input().validity.valueMissing).toBe(true);
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(false);
    await user.click(input());
    expect(input().validity.valid).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  describe('reset', () => {
    function ResettableForm({ children }: { children: ReactNode }) {
      return (
        <form data-testid="form">
          {children}
          <button type="reset">Reset</button>
        </form>
      );
    }

    it('a reset button returns an uncontrolled checkbox to defaultChecked without calling onCheckedChange', async () => {
      const user = userEvent.setup();
      const onCheckedChange = vi.fn();
      render(
        <ResettableForm>
          <CheckboxFixture defaultChecked onCheckedChange={onCheckedChange} />
        </ResettableForm>,
      );
      await user.click(input());
      expect(input().checked).toBe(false);
      onCheckedChange.mockClear();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await tick();
      expect(input().checked).toBe(true);
      expect(screen.getByTestId('root')).toHaveAttribute('data-checked');
      expect(onCheckedChange).not.toHaveBeenCalled();
    });

    it('form.reset() returns an unchecked default to unchecked', async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <CheckboxFixture />
        </ResettableForm>,
      );
      await user.click(input());
      expect(input().checked).toBe(true);
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      await tick();
      expect(input().checked).toBe(false);
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-checked');
    });

    it('returns to an indeterminate default', async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <CheckboxFixture defaultChecked="indeterminate" />
        </ResettableForm>,
      );
      await user.click(input());
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      await tick();
      expect(input().checked).toBe(false);
      expect(input().indeterminate).toBe(true);
      expect(screen.getByTestId('root')).toHaveAttribute('data-indeterminate');
    });

    it("React 19's requestFormReset after an action resets it too", async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <CheckboxFixture defaultChecked />
        </ResettableForm>,
      );
      await user.click(input());
      expect(input().checked).toBe(false);
      await act(async () => {
        startTransition(() => {
          requestFormReset(screen.getByTestId('form') as HTMLFormElement);
        });
      });
      await tick();
      expect(input().checked).toBe(true);
      expect(screen.getByTestId('root')).toHaveAttribute('data-checked');
    });

    it('a controlled checkbox is not reset by the library: the consumer owns the state, and the DOM follows it', async () => {
      const user = userEvent.setup();
      const onCheckedChange = vi.fn();
      function Host() {
        const [checked, setChecked] = useState(true);
        return (
          <ResettableForm>
            <CheckboxFixture
              checked={checked}
              onCheckedChange={(next) => {
                onCheckedChange(next);
                setChecked(next);
              }}
            />
          </ResettableForm>
        );
      }
      render(<Host />);
      await user.click(input());
      expect(input().checked).toBe(false);
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await tick();
      // The browser's reset restored the mounted checkedness, the library wrote the displayed state back.
      expect(input().checked).toBe(false);
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-checked');
      expect(onCheckedChange).toHaveBeenCalledTimes(1);
    });

    it('stops listening to the form after unmount', async () => {
      const { unmount } = render(
        <ResettableForm>
          <CheckboxFixture />
        </ResettableForm>,
      );
      const form = screen.getByTestId('form') as HTMLFormElement;
      const remove = vi.spyOn(form, 'removeEventListener');
      unmount();
      expect(remove).toHaveBeenCalledWith('reset', expect.any(Function));
    });
  });
});

describe('Checkbox: disabled and read-only', () => {
  it('disabled sets the native disabled and data-disabled, and a click changes nothing', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxFixture disabled onCheckedChange={onCheckedChange} />);
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('control')).toHaveAttribute('data-disabled', '');
    await user.click(input());
    await user.click(screen.getByTestId('label'));
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(input().checked).toBe(false);
  });

  it('a disabled Fieldset disables it, and the legend is exempt', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend>
          <CheckboxFixture inputProps={{ 'aria-label': 'in legend' }} withLabel={false} />
        </FieldsetLegend>
        <CheckboxFixture inputProps={{ 'aria-label': 'in body' }} withLabel={false} />
      </FieldsetRoot>,
    );
    expect(screen.getByLabelText('in body')).toBeDisabled();
    expect(screen.getByLabelText('in legend')).toBeEnabled();
  });

  it('a Field disables, requires and makes it read-only through its own props', () => {
    render(
      <FieldRoot disabled required readOnly>
        <CheckboxFixture inputProps={{ 'aria-label': 'x' }} withLabel={false} />
      </FieldRoot>,
    );
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('root')).toHaveAttribute('data-required', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-readonly', '');
  });

  it('read-only blocks a click and the label, keeps the box focusable and reports aria-readonly', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxFixture readOnly defaultChecked onCheckedChange={onCheckedChange} />);
    expect(input()).toHaveAttribute('aria-readonly', 'true');
    expect(input()).not.toHaveAttribute('readonly');
    await user.click(input());
    await user.click(screen.getByTestId('label'));
    await tick();
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(input().checked).toBe(true);
    act(() => input().blur());
    await user.tab();
    expect(input()).toHaveFocus();
  });

  it('read-only blocks Space: the keydown and keyup are default-prevented and nothing changes', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxFixture readOnly onCheckedChange={onCheckedChange} />);
    expect(fireEvent.keyDown(input(), { key: ' ' })).toBe(false);
    expect(fireEvent.keyUp(input(), { key: ' ' })).toBe(false);
    await user.tab();
    await user.keyboard(' ');
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(input().checked).toBe(false);
  });

  it('a toggleable checkbox leaves Space and aria-readonly alone', () => {
    render(<CheckboxFixture />);
    expect(fireEvent.keyDown(input(), { key: ' ' })).toBe(true);
    expect(input()).not.toHaveAttribute('aria-readonly');
  });

  it('a read-only checkbox is never natively required (it is barred from validation like a read-only text input)', () => {
    render(<CheckboxFixture readOnly required />);
    expect(input()).not.toBeRequired();
    expect(screen.getByTestId('root')).toHaveAttribute('data-required', '');
  });

  it('a read-only checkbox still submits its value', () => {
    render(
      <form data-testid="form">
        <CheckboxFixture name="agree" readOnly defaultChecked />
      </form>,
    );
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('agree')).toBe('on');
  });
});

describe('Checkbox: asChild, refs and DOM props', () => {
  it('Root asChild renders the child element with the state attributes and the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <CheckboxRoot asChild ref={ref as never} defaultChecked>
        <section data-testid="root" className="mine">
          <CheckboxInput aria-label="x" />
        </section>
      </CheckboxRoot>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('SECTION');
    expect(root).toHaveClass('mine');
    expect(root).toHaveAttribute('data-checked', '');
    expect(ref.current).toBe(root);
  });

  it('Control, Indicator and Label asChild render the child with the state, aria-hidden and for', () => {
    render(
      <CheckboxRoot defaultChecked>
        <CheckboxInput data-testid="input" />
        <CheckboxControl asChild>
          <i data-testid="control" />
        </CheckboxControl>
        <CheckboxIndicator asChild>
          <b data-testid="indicator" />
        </CheckboxIndicator>
        <CheckboxLabel asChild>
          <label data-testid="label">text</label>
        </CheckboxLabel>
      </CheckboxRoot>,
    );
    expect(screen.getByTestId('control').tagName).toBe('I');
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('control')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('indicator').tagName).toBe('B');
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('label')).toHaveAttribute(
      'for',
      (screen.getByTestId('input') as HTMLInputElement).id,
    );
  });

  it('Input asChild merges the checkbox attributes onto the child input', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <CheckboxRoot onCheckedChange={onCheckedChange} name="n">
        <CheckboxInput asChild>
          <input data-testid="input" className="child" aria-label="child" />
        </CheckboxInput>
      </CheckboxRoot>,
    );
    expect(input()).toHaveClass('child');
    expect(input().type).toBe('checkbox');
    expect(input().name).toBe('n');
    await user.click(input());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('forwards the ref of every part to its DOM node', () => {
    const refs = {
      root: createRef<HTMLSpanElement>(),
      input: createRef<HTMLInputElement>(),
      control: createRef<HTMLSpanElement>(),
      indicator: createRef<HTMLSpanElement>(),
      label: createRef<HTMLLabelElement>(),
    };
    render(
      <CheckboxRoot ref={refs.root}>
        <CheckboxInput ref={refs.input} />
        <CheckboxControl ref={refs.control}>
          <CheckboxIndicator ref={refs.indicator} />
        </CheckboxControl>
        <CheckboxLabel ref={refs.label}>x</CheckboxLabel>
      </CheckboxRoot>,
    );
    expect(refs.root.current?.tagName).toBe('SPAN');
    expect(refs.input.current?.tagName).toBe('INPUT');
    expect(refs.control.current?.tagName).toBe('SPAN');
    expect(refs.indicator.current?.tagName).toBe('SPAN');
    expect(refs.label.current?.tagName).toBe('LABEL');
  });

  it('spreads DOM props, className and event handlers on every part', async () => {
    const user = userEvent.setup();
    const onFocus = vi.fn();
    const onClick = vi.fn();
    render(
      <CheckboxRoot data-x="root" className="r" title="t">
        <CheckboxInput data-x="input" className="i" onFocus={onFocus} onClick={onClick} />
        <CheckboxControl data-x="control" className="c" />
        <CheckboxIndicator data-x="indicator" className="n" />
        <CheckboxLabel data-x="label" className="l" data-testid="label">
          text
        </CheckboxLabel>
      </CheckboxRoot>,
    );
    for (const key of ['root', 'input', 'control', 'indicator', 'label']) {
      expect(document.querySelector(`[data-x="${key}"]`)).not.toBeNull();
    }
    expect(document.querySelector('[data-x="input"]')).toHaveClass('i');
    await user.click(document.querySelector('[data-x="input"]')!);
    expect(onFocus).toHaveBeenCalled();
    expect(onClick).toHaveBeenCalled();
  });

  it('the consumer onChange on the Input runs, and its onClick does not run while read-only', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onClick = vi.fn();
    const { rerender } = render(<CheckboxFixture inputProps={{ onChange, onClick }} />);
    await user.click(input());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<CheckboxFixture readOnly inputProps={{ onChange, onClick }} />);
    await user.click(input());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('an id on the Input is honoured and the Label follows it', () => {
    render(<CheckboxFixture inputProps={{ id: 'mine' }} />);
    expect(input().id).toBe('mine');
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'mine');
  });

  it('the type, name and checked of the Input come from the component, not the consumer', () => {
    render(<CheckboxFixture name="real" inputProps={{ type: 'text', name: 'fake' }} />);
    expect(input().type).toBe('checkbox');
    expect(input().name).toBe('real');
  });
});

describe('Checkbox: compound misuse', () => {
  const outside: Array<[string, () => ReactNode]> = [
    ['Checkbox.Input', () => <CheckboxInput />],
    ['Checkbox.Control', () => <CheckboxControl />],
    ['Checkbox.Indicator', () => <CheckboxIndicator />],
    ['Checkbox.Label', () => <CheckboxLabel>x</CheckboxLabel>],
  ];

  it.each(outside)('%s outside Checkbox.Root throws a clear error naming it', (name, render_) => {
    silenceConsoleError(() => {
      expect(() => render(<>{render_()}</>)).toThrow(
        `${name} must be rendered inside Checkbox.Root`,
      );
    });
  });

  it('useCheckboxContext throws outside Root and reports the state inside it', () => {
    function Probe() {
      const context = useCheckboxContext();
      return <output data-testid="probe">{String(context.checked)}</output>;
    }
    silenceConsoleError(() => {
      expect(() => render(<Probe />)).toThrow('must be rendered inside Checkbox.Root');
    });
    render(
      <CheckboxRoot checked="indeterminate" onCheckedChange={() => {}}>
        <CheckboxInput aria-label="x" />
        <Probe />
      </CheckboxRoot>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('indeterminate');
  });

  it('a Root without an Input throws in development', async () => {
    silenceConsoleError(() => {
      expect(() => render(<CheckboxRoot>no input</CheckboxRoot>)).toThrow(
        'Checkbox.Root must contain a Checkbox.Input',
      );
    });
  });

  it('a Root with an Input does not throw (the Input registers before the check)', async () => {
    render(<CheckboxFixture />);
    await settle();
    expect(input()).toBeInTheDocument();
  });
});
