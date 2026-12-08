import { FieldRoot as CoreFieldRoot } from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';
import { switchRecipe } from './Switch.css';

type RootProps = Parameters<typeof Switch.Root>[0];

function Toggle(props: RootProps & { label?: string }) {
  const { label = 'Email alerts', ...rest } = props;
  return (
    <Switch.Root {...rest}>
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>{label}</Switch.Label>
    </Switch.Root>
  );
}

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const polite = () => document.querySelector('[data-panux-announcer] [aria-live="polite"]');

describe('Switch', () => {
  it('renders a named native switch, off, with the Label for pointing at it', () => {
    render(<Toggle />);
    const input = screen.getByRole('switch', { name: 'Email alerts' });
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input).toHaveAttribute('type', 'checkbox');
    expect(input).not.toBeChecked();
    expect(screen.getByText('Email alerts')).toHaveAttribute('for', input.id);
  });

  it('is uncontrolled by default: Space and a label click flip it and call onCheckedChange', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Toggle onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('switch');
    await user.tab();
    expect(input).toHaveFocus();
    await user.keyboard(' ');
    expect(input).toBeChecked();
    await user.click(screen.getByText('Email alerts'));
    expect(input).not.toBeChecked();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it('is controlled: it follows `checked` and reports a change without changing itself', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Toggle checked={false} onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('switch');
    await user.click(input);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(input).not.toBeChecked();
    rerender(<Toggle checked onCheckedChange={onCheckedChange} />);
    expect(input).toBeChecked();
  });

  it('shows data-checked as a presence attribute and data-state idle on every part', () => {
    const { container, rerender } = render(<Toggle checked onCheckedChange={() => {}} />);
    const parts = () => Array.from(container.querySelectorAll('span, input, label'));
    for (const part of parts()) {
      expect(part).toHaveAttribute('data-checked', '');
      expect(part).toHaveAttribute('data-state', 'idle');
    }
    rerender(<Toggle checked={false} onCheckedChange={() => {}} />);
    for (const part of parts()) expect(part).not.toHaveAttribute('data-checked');
  });

  it('draws a thumb with a private check glyph, aria-hidden, that CSS shows only on success', () => {
    const { container } = render(<Toggle />);
    const glyphs = container.querySelectorAll('[data-panux-toggle-glyph]');
    expect(Array.from(glyphs).map((g) => g.getAttribute('data-panux-toggle-glyph'))).toEqual([
      'check',
    ]);
    expect(glyphs[0]).toHaveAttribute('aria-hidden', 'true');
  });

  it('applies the recipe classes and the default variants, and appends a consumer className', () => {
    const { container } = render(<Toggle className="mine" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveClass('mine');
    for (const name of switchRecipe().split(' ')) expect(root).toHaveClass(name);
  });

  it('each axis value gets its own class', () => {
    const base = switchRecipe();
    for (const props of [{ size: 'lg' }, { radius: 'full' }, { colorScheme: 'danger' }] as const) {
      expect(switchRecipe(props)).not.toBe(base);
      const { container, unmount } = render(<Toggle {...props} />);
      const root = container.firstElementChild as HTMLElement;
      for (const name of switchRecipe(props).split(' ')) expect(root).toHaveClass(name);
      unmount();
    }
  });

  it('disabled and read-only reach the input and the data attributes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Toggle disabled />);
    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByText('Email alerts')).toHaveAttribute('data-disabled', '');
    rerender(<Toggle readOnly />);
    const input = screen.getByRole('switch');
    expect(input).toHaveAttribute('aria-readonly', 'true');
    await user.click(input);
    expect(input).not.toBeChecked();
  });

  it('submits its name and value with a form only while on, and resets to its default', () => {
    const { container } = render(
      <form>
        <Toggle name="alerts" value="yes" defaultChecked label="A" />
        <button type="reset">reset</button>
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    expect(new FormData(form).get('alerts')).toBe('yes');
    fireEvent.click(screen.getByRole('switch'));
    expect(new FormData(form).get('alerts')).toBeNull();
    fireEvent.click(screen.getByText('reset'));
    return Promise.resolve().then(() => {
      expect(new FormData(form).get('alerts')).toBe('yes');
    });
  });

  it('forwards the ref of every part and spreads DOM props', () => {
    const root = createRef<HTMLSpanElement>();
    const input = createRef<HTMLInputElement>();
    const control = createRef<HTMLSpanElement>();
    const thumb = createRef<HTMLSpanElement>();
    const label = createRef<HTMLLabelElement>();
    render(
      <Switch.Root ref={root} data-x="root" title="t">
        <Switch.Input ref={input} data-x="input" />
        <Switch.Control ref={control} data-x="control">
          <Switch.Thumb ref={thumb} data-x="thumb" />
        </Switch.Control>
        <Switch.Label ref={label} data-x="label">
          L
        </Switch.Label>
      </Switch.Root>,
    );
    expect(root.current).toBeInstanceOf(HTMLSpanElement);
    expect(root.current).toHaveAttribute('title', 't');
    expect(input.current).toBeInstanceOf(HTMLInputElement);
    expect(control.current).toBeInstanceOf(HTMLSpanElement);
    expect(thumb.current).toBeInstanceOf(HTMLSpanElement);
    expect(label.current).toBeInstanceOf(HTMLLabelElement);
    for (const [name, ref] of Object.entries({ root, input, control, thumb, label })) {
      expect(ref.current, name).toHaveAttribute('data-x', name);
    }
  });

  it('asChild renders the child element for the Root, the Control and the Label and keeps the recipe class', () => {
    render(
      <Switch.Root asChild>
        <div data-testid="root">
          <Switch.Input aria-label="n" />
          <Switch.Control asChild>
            <i data-testid="control" />
          </Switch.Control>
          <Switch.Label asChild>
            <label data-testid="label">x</label>
          </Switch.Label>
        </div>
      </Switch.Root>,
    );
    expect(screen.getByTestId('root').tagName).toBe('DIV');
    expect(screen.getByTestId('root')).toHaveClass(...switchRecipe().split(' '));
    expect(screen.getByTestId('control').tagName).toBe('I');
    expect(screen.getByTestId('control')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('label')).toHaveAttribute('for');
  });

  it('asChild on the Thumb lets the child own the glyph', () => {
    const { container } = render(
      <Switch.Root>
        <Switch.Input aria-label="n" />
        <Switch.Control>
          <Switch.Thumb asChild>
            <b>mine</b>
          </Switch.Thumb>
        </Switch.Control>
      </Switch.Root>,
    );
    expect(container.querySelector('b')).toHaveTextContent('mine');
    expect(container.querySelector('[data-panux-toggle-glyph]')).toBeNull();
  });
});

describe('Switch onAction lifecycle', () => {
  beforeEach(() => {
    document.querySelector('[data-panux-announcer]')?.remove();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const click = () => act(() => void fireEvent.click(screen.getByRole('switch')));
  const states = () =>
    Array.from(document.querySelectorAll('span, input, label')).map((el) =>
      el.getAttribute('data-state'),
    );

  it('flips optimistically, goes pending then success, ignores clicks while pending and returns to idle after resetAfter', async () => {
    const pending = deferred();
    const onAction = vi.fn((_checked: boolean) => pending.promise);
    render(<Toggle onAction={onAction} />);
    const input = screen.getByRole('switch');
    await click();
    expect(input).toBeChecked();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]?.[0]).toBe(true);
    expect(states().every((s) => s === 'pending')).toBe(true);
    expect(input).toHaveAttribute('aria-busy', 'true');
    // A click while pending is prevented: the action is not called again and the displayed value does not change.
    let notPrevented = true;
    await act(async () => {
      notPrevented = fireEvent.click(input);
    });
    expect(notPrevented).toBe(false);
    expect(input).toHaveAttribute('data-checked', '');
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
    expect(states().every((s) => s === 'success')).toBe(true);
    expect(input).not.toHaveAttribute('aria-busy');
    await act(async () => void vi.advanceTimersByTime(1999));
    expect(states().every((s) => s === 'success')).toBe(true);
    await act(async () => void vi.advanceTimersByTime(2));
    expect(states().every((s) => s === 'idle')).toBe(true);
    expect(input).toBeChecked();
  });

  it('reverts to the previous value on a rejection, reports it through onCheckedChange and shows error', async () => {
    const pending = deferred();
    const onCheckedChange = vi.fn();
    render(<Toggle onAction={() => pending.promise} onCheckedChange={onCheckedChange} />);
    const input = screen.getByRole('switch');
    await click();
    expect(input).toBeChecked();
    await act(async () => pending.reject(new Error('nope')));
    expect(input).not.toBeChecked();
    expect(states().every((s) => s === 'error')).toBe(true);
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
    await act(async () => void vi.advanceTimersByTime(2001));
    expect(states().every((s) => s === 'idle')).toBe(true);
  });

  it('keeps the state until the next flip when resetAfter is 0', async () => {
    const pending = deferred();
    render(<Toggle onAction={() => pending.promise} resetAfter={0} />);
    await click();
    await act(async () => pending.resolve());
    await act(async () => void vi.advanceTimersByTime(60_000));
    expect(states().every((s) => s === 'success')).toBe(true);
  });

  it('stays idle for a handler that returns synchronously and with no onAction', async () => {
    const onAction = vi.fn();
    const { unmount } = render(<Toggle onAction={onAction} />);
    await click();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(states().every((s) => s === 'idle')).toBe(true);
    unmount();
    render(<Toggle />);
    await click();
    expect(states().every((s) => s === 'idle')).toBe(true);
  });

  it('is controlled through `state`, reporting transitions through onStateChange', async () => {
    const pending = deferred();
    const onStateChange = vi.fn();
    render(<Toggle state="idle" onStateChange={onStateChange} onAction={() => pending.promise} />);
    await click();
    expect(onStateChange).toHaveBeenCalledWith('pending');
    // The prop still says idle, and the displayed state follows the prop.
    expect(states().every((s) => s === 'idle')).toBe(true);
    await act(async () => pending.resolve());
    expect(onStateChange).toHaveBeenCalledWith('success');
  });

  it('announces the pending, success and error labels politely, and nothing on mount or without labels', async () => {
    const first = deferred();
    const { unmount } = render(
      <Toggle pendingLabel="Saving" successLabel="Saved" onAction={() => first.promise} />,
    );
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
    await click();
    await act(async () => void vi.advanceTimersByTime(100));
    expect(polite()?.textContent).toBe('Saving');
    await act(async () => first.resolve());
    await act(async () => void vi.advanceTimersByTime(100));
    expect(polite()?.textContent).toBe('Saved');
    unmount();

    const second = deferred();
    render(<Toggle errorLabel="Save failed" onAction={() => second.promise} />);
    await click();
    await act(async () => second.reject(new Error('x')));
    await act(async () => void vi.advanceTimersByTime(100));
    expect(polite()?.textContent).toBe('Save failed');
  });
});

describe('Switch compound misuse', () => {
  it.each([
    ['Input', <Switch.Input key="i" />],
    ['Control', <Switch.Control key="c" />],
    ['Thumb', <Switch.Thumb key="t" />],
    ['Label', <Switch.Label key="l" />],
  ])('Switch.%s outside Switch.Root throws a message naming both', (part, node) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(node)).toThrow(new RegExp(`Switch\\.${part}.*Switch\\.Root`));
    error.mockRestore();
  });

  it('a Root without its Input throws in development', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Switch.Root />)).toThrow(/Switch\.Input/);
    error.mockRestore();
  });
});

describe('Switch in a Field', () => {
  it('uses the Field label and disabled state', async () => {
    const { Field } = await import('../Field/Field');
    render(
      <Field.Root disabled>
        <Field.Label>Notify me</Field.Label>
        <Switch.Root>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Root>
      </Field.Root>,
    );
    const input = screen.getByRole('switch', { name: /Notify me/ });
    expect(input).toBeDisabled();
    await act(async () => {});
  });

  it('registers with a core Field root like any native control', () => {
    render(
      <CoreFieldRoot invalid>
        <Toggle />
      </CoreFieldRoot>,
    );
    expect(screen.getByRole('switch')).toHaveAttribute('aria-invalid', 'true');
  });
});
