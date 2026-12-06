import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, startTransition, useState, type ReactNode } from 'react';
import { requestFormReset } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { FieldRoot, FieldsetLegend, FieldsetRoot } from '../Field/Field';
import { silenceConsoleError, SwitchFixture, tick } from '../Checkbox/toggleTestUtils';
import {
  SwitchControl,
  SwitchInput,
  SwitchLabel,
  SwitchRoot,
  SwitchThumb,
  useSwitchContext,
} from './Switch';

const input = () => screen.getByTestId('input') as HTMLInputElement;
const PARTS = ['root', 'input', 'control', 'thumb', 'label'];

describe('Switch: the native input and its state', () => {
  it('renders a native checkbox input with role=switch, an aria-hidden control and thumb, and a label for it', () => {
    render(<SwitchFixture />);
    expect(input().type).toBe('checkbox');
    expect(input()).toHaveAttribute('role', 'switch');
    expect(screen.getByRole('switch', { name: 'Wi-Fi' })).toBe(input());
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('thumb')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('label')).toHaveAttribute('for', input().id);
  });

  it('is off by default and follows defaultChecked', () => {
    const { unmount } = render(<SwitchFixture />);
    expect(input().checked).toBe(false);
    unmount();
    render(<SwitchFixture defaultChecked />);
    expect(input().checked).toBe(true);
  });

  it('uncontrolled: a click, the label and Space flip it and onCheckedChange gets a boolean each time', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<SwitchFixture onCheckedChange={onCheckedChange} />);
    await user.click(input());
    await user.click(screen.getByTestId('label'));
    await user.keyboard(' ');
    expect(onCheckedChange.mock.calls).toEqual([[true], [false], [true]]);
    expect(input().checked).toBe(true);
  });

  it('controlled: the displayed state follows the prop, and a consumer that ignores the change keeps it', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(
      <SwitchFixture checked={false} onCheckedChange={onCheckedChange} />,
    );
    await user.click(input());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(input().checked).toBe(false);
    rerender(<SwitchFixture checked onCheckedChange={onCheckedChange} />);
    expect(input().checked).toBe(true);
  });

  it('data-checked is a presence attribute on every part, and data-state is always present as idle', () => {
    const { rerender } = render(<SwitchFixture checked onCheckedChange={() => {}} />);
    for (const id of PARTS) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-checked', '');
      expect(screen.getByTestId(id)).toHaveAttribute('data-state', 'idle');
    }
    rerender(<SwitchFixture checked={false} onCheckedChange={() => {}} />);
    for (const id of PARTS) {
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-checked');
      expect(screen.getByTestId(id)).toHaveAttribute('data-state', 'idle');
      expect(screen.getByTestId(id)).not.toHaveAttribute('data-indeterminate');
    }
  });

  it('a consumer data-state or data-checked is replaced by the component', () => {
    render(
      <SwitchRoot data-state="success" data-checked="x">
        <SwitchInput data-testid="input" data-state="error" aria-label="x" />
      </SwitchRoot>,
    );
    expect(screen.getByTestId('input')).toHaveAttribute('data-state', 'idle');
    expect(screen.getByTestId('input')).not.toHaveAttribute('data-checked');
  });

  it('has no aria-busy while idle', () => {
    render(<SwitchFixture />);
    expect(input()).not.toHaveAttribute('aria-busy');
  });
});

describe('Switch: the form', () => {
  const data = () => new FormData(screen.getByTestId('form') as HTMLFormElement);

  it('submits "on" (or the value prop) when on and nothing when off', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <SwitchFixture name="wifi" />
      </form>,
    );
    expect(data().has('wifi')).toBe(false);
    await user.click(input());
    expect(data().get('wifi')).toBe('on');
  });

  it('submits the value prop', () => {
    render(
      <form data-testid="form">
        <SwitchFixture name="wifi" value="enabled" defaultChecked />
      </form>,
    );
    expect(data().get('wifi')).toBe('enabled');
  });

  it('a required switch is natively invalid while off', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <SwitchFixture name="wifi" required />
      </form>,
    );
    expect(input()).toBeRequired();
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(false);
    await user.click(input());
    expect((screen.getByTestId('form') as HTMLFormElement).checkValidity()).toBe(true);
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

    it('a reset button returns an uncontrolled switch to defaultChecked without calling onCheckedChange', async () => {
      const user = userEvent.setup();
      const onCheckedChange = vi.fn();
      render(
        <ResettableForm>
          <SwitchFixture defaultChecked onCheckedChange={onCheckedChange} />
        </ResettableForm>,
      );
      await user.click(input());
      onCheckedChange.mockClear();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await tick();
      expect(input().checked).toBe(true);
      expect(screen.getByTestId('root')).toHaveAttribute('data-checked', '');
      expect(onCheckedChange).not.toHaveBeenCalled();
    });

    it('form.reset() returns an off default to off', async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <SwitchFixture />
        </ResettableForm>,
      );
      await user.click(input());
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      await tick();
      expect(input().checked).toBe(false);
      expect(screen.getByTestId('thumb')).not.toHaveAttribute('data-checked');
    });

    it("React 19's requestFormReset resets it too", async () => {
      const user = userEvent.setup();
      render(
        <ResettableForm>
          <SwitchFixture defaultChecked />
        </ResettableForm>,
      );
      await user.click(input());
      await act(async () => {
        startTransition(() => {
          requestFormReset(screen.getByTestId('form') as HTMLFormElement);
        });
      });
      await tick();
      expect(input().checked).toBe(true);
    });

    it('a controlled switch is not reset by the library, and the DOM follows its state', async () => {
      const user = userEvent.setup();
      function Host() {
        const [checked, setChecked] = useState(true);
        return (
          <ResettableForm>
            <SwitchFixture checked={checked} onCheckedChange={setChecked} />
          </ResettableForm>
        );
      }
      render(<Host />);
      await user.click(input());
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await tick();
      expect(input().checked).toBe(false);
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-checked');
    });
  });
});

describe('Switch: disabled and read-only', () => {
  it('disabled sets the native disabled and data-disabled and ignores clicks', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<SwitchFixture disabled onCheckedChange={onCheckedChange} />);
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-disabled', '');
    await user.click(input());
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('a disabled Fieldset disables it and the legend is exempt', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend>
          <SwitchFixture label="In legend" />
        </FieldsetLegend>
        <SwitchFixture label="In body" />
      </FieldsetRoot>,
    );
    expect(screen.getByLabelText('In body')).toBeDisabled();
    expect(screen.getByLabelText('In legend')).toBeEnabled();
  });

  it('a Field passes required, disabled and read-only', () => {
    render(
      <FieldRoot required disabled readOnly>
        <SwitchFixture inputProps={{ 'aria-label': 'x' }} withLabel={false} />
      </FieldRoot>,
    );
    expect(input()).toBeDisabled();
    expect(screen.getByTestId('root')).toHaveAttribute('data-required', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-readonly', '');
  });

  it('read-only blocks a click and the label, keeps focus and reports aria-readonly', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<SwitchFixture readOnly defaultChecked onCheckedChange={onCheckedChange} />);
    expect(input()).toHaveAttribute('aria-readonly', 'true');
    await user.click(input());
    await user.click(screen.getByTestId('label'));
    await tick();
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(input().checked).toBe(true);
    act(() => input().blur());
    await user.tab();
    expect(input()).toHaveFocus();
  });

  it('read-only blocks Space', () => {
    render(<SwitchFixture readOnly />);
    expect(fireEvent.keyDown(input(), { key: ' ' })).toBe(false);
    expect(fireEvent.keyUp(input(), { key: ' ' })).toBe(false);
  });

  it('read-only never makes the switch natively required', () => {
    render(<SwitchFixture readOnly required />);
    expect(input()).not.toBeRequired();
  });
});

describe('Switch: asChild, refs and DOM props', () => {
  it('Root asChild renders the child with the state and the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <SwitchRoot asChild ref={ref as never} defaultChecked>
        <section data-testid="root" className="mine">
          <SwitchInput aria-label="x" />
        </section>
      </SwitchRoot>,
    );
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
    expect(screen.getByTestId('root')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-state', 'idle');
    expect(ref.current).toBe(screen.getByTestId('root'));
  });

  it('Control, Thumb and Label asChild render the child with the state', () => {
    render(
      <SwitchRoot defaultChecked>
        <SwitchInput data-testid="input" />
        <SwitchControl asChild>
          <i data-testid="control" />
        </SwitchControl>
        <SwitchThumb asChild>
          <b data-testid="thumb" />
        </SwitchThumb>
        <SwitchLabel asChild>
          <label data-testid="label">text</label>
        </SwitchLabel>
      </SwitchRoot>,
    );
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('control')).toHaveAttribute('data-checked', '');
    expect(screen.getByTestId('thumb').tagName).toBe('B');
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-state', 'idle');
    expect(screen.getByTestId('label')).toHaveAttribute(
      'for',
      (screen.getByTestId('input') as HTMLInputElement).id,
    );
  });

  it('Input asChild merges the switch attributes onto the child input', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <SwitchRoot onCheckedChange={onCheckedChange} name="n">
        <SwitchInput asChild>
          <input data-testid="input" className="child" aria-label="child" />
        </SwitchInput>
      </SwitchRoot>,
    );
    expect(input()).toHaveAttribute('role', 'switch');
    expect(input()).toHaveClass('child');
    expect(input().name).toBe('n');
    await user.click(input());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('forwards the ref of every part', () => {
    const refs = {
      root: createRef<HTMLSpanElement>(),
      input: createRef<HTMLInputElement>(),
      control: createRef<HTMLSpanElement>(),
      thumb: createRef<HTMLSpanElement>(),
      label: createRef<HTMLLabelElement>(),
    };
    render(
      <SwitchRoot ref={refs.root}>
        <SwitchInput ref={refs.input} />
        <SwitchControl ref={refs.control}>
          <SwitchThumb ref={refs.thumb} />
        </SwitchControl>
        <SwitchLabel ref={refs.label}>x</SwitchLabel>
      </SwitchRoot>,
    );
    expect(refs.root.current?.tagName).toBe('SPAN');
    expect(refs.input.current?.getAttribute('role')).toBe('switch');
    expect(refs.control.current?.tagName).toBe('SPAN');
    expect(refs.thumb.current?.tagName).toBe('SPAN');
    expect(refs.label.current?.tagName).toBe('LABEL');
  });

  it('spreads DOM props and honours a consumer id on the Input (the Label follows)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <SwitchRoot data-x="root" className="r">
        <SwitchInput id="mine" data-x="input" onClick={onClick} />
        <SwitchControl data-x="control">
          <SwitchThumb data-x="thumb" />
        </SwitchControl>
        <SwitchLabel data-x="label" data-testid="label">
          t
        </SwitchLabel>
      </SwitchRoot>,
    );
    for (const key of ['root', 'input', 'control', 'thumb', 'label']) {
      expect(document.querySelector(`[data-x="${key}"]`)).not.toBeNull();
    }
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'mine');
    await user.click(document.querySelector('[data-x="input"]')!);
    expect(onClick).toHaveBeenCalled();
  });

  it('role, type and checked of the Input come from the component', () => {
    render(<SwitchFixture inputProps={{ role: 'checkbox', type: 'text' }} />);
    expect(input()).toHaveAttribute('role', 'switch');
    expect(input().type).toBe('checkbox');
  });
});

describe('Switch: compound misuse', () => {
  it.each([
    ['Switch.Input', () => <SwitchInput />],
    ['Switch.Control', () => <SwitchControl />],
    ['Switch.Thumb', () => <SwitchThumb />],
    ['Switch.Label', () => <SwitchLabel>x</SwitchLabel>],
  ] as Array<[string, () => ReactNode]>)(
    '%s outside Switch.Root throws a clear error naming it',
    (name, element) => {
      silenceConsoleError(() => {
        expect(() => render(<>{element()}</>)).toThrow(
          `${name} must be rendered inside Switch.Root`,
        );
      });
    },
  );

  it('useSwitchContext throws outside Root and reports checked and state inside it', () => {
    function Probe() {
      const context = useSwitchContext();
      return (
        <output data-testid="probe">
          {String(context.checked)}|{context.state}
        </output>
      );
    }
    silenceConsoleError(() => {
      expect(() => render(<Probe />)).toThrow('must be rendered inside Switch.Root');
    });
    render(
      <SwitchRoot defaultChecked>
        <SwitchInput aria-label="x" />
        <Probe />
      </SwitchRoot>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('true|idle');
  });

  it('a Root without an Input throws in development', () => {
    silenceConsoleError(() => {
      expect(() => render(<SwitchRoot>no input</SwitchRoot>)).toThrow(
        'Switch.Root must contain a Switch.Input',
      );
    });
  });
});
