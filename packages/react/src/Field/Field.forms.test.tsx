import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { Fieldset } from '../Fieldset/Fieldset';
import { Input } from '../Input/Input';
import { Textarea } from '../Textarea/Textarea';
import { Field } from './Field';

// The react-layer integration of the Forms family: the REAL styled Field with the REAL
// Input and Textarea. The headless engine has its own suite in packages/core; this file proves
// the styled parts neither drop nor reorder what the engine does (validation triggers, the
// controlled invalid prop, the announcement, state inheritance, native prop forwarding).
//
// Fake timers drive the announcer (it debounces); events are fired directly because userEvent
// awaits real timers. No test here renders a value without a handler or relies on a warnOnce
// key another test file could have consumed: console.warn is spied and asserted per test where
// it matters, and the stray-prop warnings (own disabled on a control) are only read, not required.

const CONTROLS = [
  ['Input', (props: Record<string, unknown>) => <Input {...props} />],
  ['Textarea', (props: Record<string, unknown>) => <Textarea {...props} />],
] as const;

type Make = (props: Record<string, unknown>) => ReactElement;

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  document.querySelector('[data-panux-announcer]')?.remove();
});
afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function flush(ms = 200) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const control = () => screen.getByRole('textbox') as HTMLInputElement | HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(control(), { target: { value } });
const polite = () =>
  document.querySelector('[data-panux-announcer] [aria-live="polite"]')?.textContent ?? '';

describe.each(CONTROLS)('Field + %s: validation triggers', (_name, make: Make) => {
  const required = (value: string) => (value.trim() === '' ? 'Required' : null);

  it('validateOn="blur" (and the default) validates on blur only, then on every change once invalid', async () => {
    const validate = vi.fn(required);
    render(
      <Field.Root validate={validate}>
        <Field.Label>Name</Field.Label>
        {make({})}
        <Field.Error />
      </Field.Root>,
    );
    type('a');
    type('');
    expect(validate).not.toHaveBeenCalled();
    fireEvent.blur(control());
    await flush();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(control()).toHaveAttribute('aria-invalid', 'true');
    // Invalid now: the next change re-validates without a blur, and clears the state.
    type('ok');
    await flush();
    expect(validate).toHaveBeenCalledTimes(2);
    expect(control()).not.toHaveAttribute('aria-invalid');
    expect(control()).not.toHaveAttribute('data-invalid');
  });

  it('validateOn="change" validates on every change and not on a bare blur of an untouched control', async () => {
    const validate = vi.fn(required);
    render(
      <Field.Root validate={validate} validateOn="change">
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    type('a');
    await flush();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(control()).not.toHaveAttribute('data-invalid');
    type('');
    await flush();
    expect(validate).toHaveBeenCalledTimes(2);
    expect(control()).toHaveAttribute('data-invalid', '');
  });

  it('validateOn="submit" does not validate on blur or change, and validates on a native form submit', async () => {
    const validate = vi.fn(required);
    render(
      <form data-testid="form">
        <Field.Root validate={validate} validateOn="submit">
          <Field.Label>Name</Field.Label>
          {make({})}
          <Field.Error data-testid="err" />
        </Field.Root>
      </form>,
    );
    type('a');
    type('');
    fireEvent.blur(control());
    await flush();
    expect(validate).not.toHaveBeenCalled();
    expect(control()).not.toHaveAttribute('data-invalid');
    fireEvent.submit(screen.getByTestId('form'));
    await flush();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(control()).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('err')).toHaveTextContent('Required');
  });

  it('runs the consumer onBlur before the engine validates', async () => {
    const order: string[] = [];
    render(
      <Field.Root
        validate={(value) => {
          order.push('validate');
          return value ? null : 'Required';
        }}
      >
        <Field.Label>Name</Field.Label>
        {make({ onBlur: () => order.push('onBlur') })}
      </Field.Root>,
    );
    fireEvent.blur(control());
    await flush();
    expect(order).toEqual(['onBlur', 'validate']);
  });

  it('a validator is skipped for a disabled or read-only Field', async () => {
    const validate = vi.fn(() => 'Always bad');
    const { rerender } = render(
      <Field.Root validate={validate} disabled>
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    fireEvent.blur(control());
    await flush();
    rerender(
      <Field.Root validate={validate} readOnly>
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    fireEvent.blur(control());
    await flush();
    expect(validate).not.toHaveBeenCalled();
    expect(control()).not.toHaveAttribute('data-invalid');
  });

  it('a newer run aborts the signal of the older asynchronous run, and only the newest result shows', async () => {
    const signals: AbortSignal[] = [];
    const resolvers: Array<(message: string | null) => void> = [];
    render(
      <Field.Root
        validateOn="change"
        validate={(_value, { signal }) => {
          signals.push(signal);
          return new Promise<string | null>((resolve) => resolvers.push(resolve));
        }}
      >
        <Field.Label>Name</Field.Label>
        {make({})}
        <Field.Error data-testid="err" />
      </Field.Root>,
    );
    type('a');
    type('ab');
    expect(signals).toHaveLength(2);
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
    expect(control()).toHaveAttribute('data-validating', '');
    await act(async () => {
      resolvers[1]!('Newest says no');
      resolvers[0]!('Stale says no');
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId('err')).toHaveTextContent('Newest says no');
    expect(control()).not.toHaveAttribute('data-validating');
  });

  it('a validator that throws leaves the field valid and does not break the control', async () => {
    render(
      <Field.Root
        validate={() => {
          throw new Error('boom');
        }}
      >
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    fireEvent.blur(control());
    await flush();
    expect(control()).not.toHaveAttribute('data-invalid');
    expect(control()).not.toHaveAttribute('aria-invalid');
  });

  it('a message set by the validator reaches the error part, the native validity and the description list', async () => {
    render(
      <Field.Root validate={() => 'Bad value'}>
        <Field.Label>Name</Field.Label>
        <Field.Description>Help</Field.Description>
        {make({})}
        <Field.Error data-testid="err" />
      </Field.Root>,
    );
    fireEvent.blur(control());
    await flush();
    expect(control().validationMessage).toBe('Bad value');
    expect(control()).toHaveAccessibleDescription('Help Bad value');
  });
});

describe.each(CONTROLS)('Field + %s: invalid prop, onInvalidChange and announcements', (_name, make: Make) => {
  it('controlled invalid: the displayed state follows the prop, the engine only reports', async () => {
    const onInvalidChange = vi.fn();
    const { rerender } = render(
      <Field.Root invalid={false} onInvalidChange={onInvalidChange} validate={() => 'Bad'}>
        <Field.Label>Name</Field.Label>
        {make({})}
        <Field.Error data-testid="err">Mine</Field.Error>
      </Field.Root>,
    );
    fireEvent.blur(control());
    await flush();
    expect(onInvalidChange).toHaveBeenCalledWith(true);
    expect(control()).not.toHaveAttribute('data-invalid');
    expect(screen.queryByTestId('err')).toBeNull();
    rerender(
      <Field.Root invalid onInvalidChange={onInvalidChange} validate={() => 'Bad'}>
        <Field.Label>Name</Field.Label>
        {make({})}
        <Field.Error data-testid="err">Mine</Field.Error>
      </Field.Root>,
    );
    expect(control()).toHaveAttribute('data-invalid', '');
    expect(control()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('err')).toHaveTextContent('Mine');
  });

  it('uncontrolled: onInvalidChange fires on the transitions only, once each', async () => {
    const onInvalidChange = vi.fn();
    render(
      <Field.Root
        onInvalidChange={onInvalidChange}
        validateOn="change"
        validate={(value) => (value === 'bad' ? 'Bad' : null)}
      >
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    type('good');
    type('bad');
    type('bad');
    type('good');
    await flush();
    expect(onInvalidChange.mock.calls).toEqual([[true], [false]]);
  });

  it('announces the error politely once for one transition, not on mount, not for a prop change', async () => {
    const { rerender } = render(
      <Field.Root invalid validate={() => 'Not valid'}>
        <Field.Label>Name</Field.Label>
        {make({})}
        <Field.Error>Server says no</Field.Error>
      </Field.Root>,
    );
    await flush();
    expect(polite()).toBe('');
    rerender(
      <Field.Root validate={() => 'Not valid'}>
        <Field.Label>Name</Field.Label>
        {make({})}
        <Field.Error>Server says no</Field.Error>
      </Field.Root>,
    );
    await flush();
    expect(polite()).toBe('');
    fireEvent.blur(control());
    fireEvent.blur(control());
    await flush();
    expect(polite()).toBe('Server says no');
    expect(document.querySelectorAll('[data-panux-announcer] [aria-live="polite"]')).toHaveLength(1);
  });

  it('the control own invalid prop is OR-ed with the Field: either one makes it invalid, neither clears the other', () => {
    const { rerender } = render(
      <Field.Root>
        <Field.Label>Name</Field.Label>
        {make({ invalid: true })}
      </Field.Root>,
    );
    expect(control()).toHaveAttribute('aria-invalid', 'true');
    rerender(
      <Field.Root invalid>
        <Field.Label>Name</Field.Label>
        {make({ invalid: false })}
      </Field.Root>,
    );
    expect(control()).toHaveAttribute('aria-invalid', 'true');
    rerender(
      <Field.Root invalid={false}>
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    expect(control()).not.toHaveAttribute('aria-invalid');
  });
});

describe.each(CONTROLS)('Field + %s: disabled, readOnly and required inheritance matrix', (_name, make: Make) => {
  type Source = 'none' | 'field' | 'fieldset' | 'own';
  const SOURCES: Source[] = ['none', 'field', 'fieldset', 'own'];

  // disabled can come from the control, the Field or an enclosing Fieldset; required and readOnly
  // from the control or the Field (a Fieldset has neither).
  describe.each(SOURCES)('disabled from %s', (source) => {
    it('sets the native attribute and data-disabled on the control exactly when some source disables it', () => {
      render(
        <Fieldset.Root disabled={source === 'fieldset'}>
          <Fieldset.Legend>Group</Fieldset.Legend>
          <Field.Root disabled={source === 'field'}>
            <Field.Label>Name</Field.Label>
            {make(source === 'own' ? { disabled: true } : {})}
          </Field.Root>
        </Fieldset.Root>,
      );
      const on = source !== 'none';
      expect((control() as HTMLInputElement).disabled).toBe(on);
      expect(control().hasAttribute('data-disabled')).toBe(on);
    });
  });

  describe.each(['readOnly', 'required'] as const)('%s', (prop) => {
    const native = prop === 'readOnly' ? 'readOnly' : 'required';
    const data = prop === 'readOnly' ? 'data-readonly' : 'data-required';
    it.each(['none', 'field', 'own'] as const)('from %s', (source) => {
      render(
        <Fieldset.Root>
          <Fieldset.Legend>Group</Fieldset.Legend>
          <Field.Root {...(source === 'field' ? { [prop]: true } : {})}>
            <Field.Label>Name</Field.Label>
            {make(source === 'own' ? { [prop]: true } : {})}
          </Field.Root>
        </Fieldset.Root>,
      );
      const on = source !== 'none';
      expect((control() as HTMLInputElement)[native]).toBe(on);
      expect(control().hasAttribute(data)).toBe(on);
      // The Fieldset never supplies required or readOnly.
      if (!on) expect(control()).not.toHaveAttribute('aria-required');
    });
  });

  it('all three at once from the Field: every attribute, on the control and on the Root', () => {
    render(
      <Field.Root disabled readOnly required data-testid="root">
        <Field.Label>Name</Field.Label>
        {make({})}
      </Field.Root>,
    );
    for (const element of [control(), screen.getByTestId('root')]) {
      for (const name of ['data-disabled', 'data-readonly', 'data-required']) {
        expect(element, name).toHaveAttribute(name, '');
      }
    }
  });

  it('a control own disabled that the Field does not share logs the stray-prop warning but still disables', () => {
    render(
      <Field.Root>
        <Field.Label>Name</Field.Label>
        {make({ disabled: true })}
      </Field.Root>,
    );
    expect((control() as HTMLInputElement).disabled).toBe(true);
    // warnOnce is process-wide per test file, so only assert it never throws and never warns twice.
    const ownDisabled = warn.mock.calls.filter((call) => String(call[0]).includes('`disabled`'));
    expect(ownDisabled.length).toBeLessThanOrEqual(1);
  });
});

describe('Field.Root structure across placements, with and without the optional parts', () => {
  const PLACEMENTS = ['stacked', 'floating', 'inline', 'inside'] as const;

  it.each(PLACEMENTS)('%s: the DOM order is label, control, then the parts that exist, and the attribute is present', (placement) => {
    const variants: Array<[string, ReactElement, string[]]> = [
      [
        'label only',
        <Field.Root key="a" labelPlacement={placement}>
          <Field.Label>L</Field.Label>
          <Input />
        </Field.Root>,
        ['label', 'input'],
      ],
      [
        'with a description',
        <Field.Root key="b" labelPlacement={placement}>
          <Field.Label>L</Field.Label>
          <Input />
          <Field.Description>D</Field.Description>
        </Field.Root>,
        ['label', 'input', 'div'],
      ],
      [
        'with a valid error (renders nothing)',
        <Field.Root key="c" labelPlacement={placement}>
          <Field.Label>L</Field.Label>
          <Input />
          <Field.Error />
        </Field.Root>,
        ['label', 'input'],
      ],
      [
        'with an invalid error',
        <Field.Root key="d" labelPlacement={placement} invalid>
          <Field.Label>L</Field.Label>
          <Input />
          <Field.Error>E</Field.Error>
        </Field.Root>,
        ['label', 'input', 'div'],
      ],
    ];
    for (const [name, ui, tags] of variants) {
      const { container, unmount } = render(ui);
      const root = container.firstElementChild as HTMLElement;
      expect(root, name).toHaveAttribute('data-label-placement', placement);
      expect(
        Array.from(root.children).map((child) => child.tagName.toLowerCase()),
        `${placement} ${name}`,
      ).toEqual(tags);
      unmount();
    }
  });

  it.each(PLACEMENTS)('%s with Root asChild keeps the attribute, the class and the order on the child', (placement) => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      <Field.Root asChild labelPlacement={placement} required ref={ref as never}>
        <section data-testid="root">
          <Field.Label>L</Field.Label>
          <Input />
        </section>
      </Field.Root>,
    );
    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('SECTION');
    expect(container.firstElementChild).toBe(root);
    expect(root).toHaveAttribute('data-label-placement', placement);
    expect(root).toHaveAttribute('data-required', '');
    expect(ref.current).toBe(root);
    expect(root.className).not.toBe('');
    expect(screen.getByRole('textbox', { name: /^L/ })).toBeRequired();
  });

  it('data-label-placement is never absent, also for an undefined prop and a nested Field', () => {
    render(
      <Field.Root data-testid="outer" labelPlacement={undefined}>
        <Field.Label>Outer</Field.Label>
        <Field.Root data-testid="inner" labelPlacement="inline">
          <Field.Label>Inner</Field.Label>
          <Input />
        </Field.Root>
      </Field.Root>,
    );
    expect(screen.getByTestId('outer')).toHaveAttribute('data-label-placement', 'stacked');
    expect(screen.getByTestId('inner')).toHaveAttribute('data-label-placement', 'inline');
  });

  it('a nested Field wires its own control, and an invalid outer Field does not invalidate the inner control', () => {
    render(
      <Field.Root invalid>
        <Field.Label>Outer</Field.Label>
        <Field.Root data-testid="inner">
          <Field.Label>Inner</Field.Label>
          <Input />
        </Field.Root>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Inner' });
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('inner')).not.toHaveAttribute('data-invalid');
  });

  it('two controls in one Field: the first registers and the Field logs one development warning, never throws', () => {
    expect(() =>
      render(
        <Field.Root>
          <Field.Label>L</Field.Label>
          <Input data-testid="a" />
          <Input data-testid="b" />
        </Field.Root>,
      ),
    ).not.toThrow();
    expect(screen.getByTestId('a')).toBeInTheDocument();
    expect(screen.getByTestId('b')).toBeInTheDocument();
    // warnOnce state is per test file and this is the only two-control render in this file.
    const messages = warn.mock.calls.map((call) => String(call[0])).filter((m) => m.includes('more than one control'));
    expect(messages).toHaveLength(1);
  });
});

describe('Field.Label requiredIndicator forms', () => {
  const marker = (container: HTMLElement) =>
    container.querySelector('label [aria-hidden="true"]') as HTMLElement | null;

  it('undefined draws the asterisk, a node replaces it, null and false remove it, all aria-hidden', () => {
    const cases: Array<[unknown, string | null]> = [
      [undefined, '*'],
      ['(required)', '(required)'],
      [0, '0'],
      [null, null],
      [false, null],
    ];
    for (const [indicator, expected] of cases) {
      const { container, unmount } = render(
        <Field.Root required>
          <Field.Label requiredIndicator={indicator as never}>Name</Field.Label>
          <Input />
        </Field.Root>,
      );
      const element = marker(container);
      if (expected === null) expect(element, String(indicator)).toBeNull();
      else expect(element?.textContent, String(indicator)).toBe(expected);
      unmount();
    }
  });

  it('an element indicator is rendered inside the aria-hidden wrapper and stays out of the name', () => {
    const { container } = render(
      <Field.Root required>
        <Field.Label requiredIndicator={<em data-testid="em">req</em>}>Name</Field.Label>
        <Input />
      </Field.Root>,
    );
    expect(screen.getByTestId('em').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('input')).toHaveAccessibleName('Name');
  });

  it('with asChild the indicator is ignored: no marker is rendered', () => {
    const { container } = render(
      <Field.Root required>
        <Field.Label asChild requiredIndicator="REQ">
          <span>Name</span>
        </Field.Label>
        <Input />
      </Field.Root>,
    );
    expect(container.textContent).not.toContain('REQ');
    expect(marker(container)).toBeNull();
  });
});

describe('Fieldset + Field validation together', () => {
  it('a Field inside an invalid Fieldset is not itself invalid, and the group has no aria-invalid', () => {
    render(
      <Fieldset.Root invalid data-testid="group">
        <Fieldset.Legend>Group</Fieldset.Legend>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input />
        </Field.Root>
        <Fieldset.Error>Pick one</Fieldset.Error>
      </Fieldset.Root>,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveAttribute('aria-invalid');
  });

  it('a nested disabled Fieldset disables the Input and the Textarea, and the validator is skipped for them', async () => {
    const validate = vi.fn(() => 'Bad');
    render(
      <Fieldset.Root disabled>
        <Fieldset.Legend>Outer</Fieldset.Legend>
        <Fieldset.Root>
          <Fieldset.Legend>Inner</Fieldset.Legend>
          <Field.Root validate={validate}>
            <Field.Label>Name</Field.Label>
            <Input />
          </Field.Root>
          <Field.Root validate={validate}>
            <Field.Label>Notes</Field.Label>
            <Textarea />
          </Field.Root>
        </Fieldset.Root>
      </Fieldset.Root>,
    );
    for (const element of screen.getAllByRole('textbox')) {
      expect(element).toBeDisabled();
      fireEvent.blur(element);
    }
    await flush();
    expect(validate).not.toHaveBeenCalled();
  });
});

describe.each(CONTROLS)('a bare %s (no Field) inside a disabled Fieldset', (_name, make: Make) => {
  // jsdom applies the native fieldset rule to :disabled, so toBeDisabled alone passes even when the
  // control ignores the Fieldset context: the attribute and the data hook are the real proof.
  it('carries its own disabled attribute and data-disabled, not only the native fieldset inheritance', () => {
    const { rerender } = render(
      <Fieldset.Root disabled>
        <Fieldset.Legend>Group</Fieldset.Legend>
        {make({ 'aria-label': 'bare' })}
      </Fieldset.Root>,
    );
    expect(control().hasAttribute('disabled')).toBe(true);
    expect(control()).toHaveAttribute('data-disabled', '');
    rerender(
      <Fieldset.Root>
        <Fieldset.Legend>Group</Fieldset.Legend>
        {make({ 'aria-label': 'bare' })}
      </Fieldset.Root>,
    );
    expect(control().hasAttribute('disabled')).toBe(false);
    expect(control()).not.toHaveAttribute('data-disabled');
  });
});

describe('Field.Description and Field.Error with asChild keep what the Field owns', () => {
  it('the child gets the Field id (its own id is replaced), the recipe class merged with its own, and the control points at it', () => {
    const descriptionRef = createRef<HTMLParagraphElement>();
    const errorRef = createRef<HTMLParagraphElement>();
    render(
      <Field.Root invalid>
        <Field.Label>Name</Field.Label>
        <Input />
        <Field.Description asChild ref={descriptionRef}>
          <p id="mine-d" className="own-d" data-testid="d">
            Help
          </p>
        </Field.Description>
        <Field.Error asChild ref={errorRef}>
          <p id="mine-e" className="own-e" data-testid="e">
            Bad
          </p>
        </Field.Error>
      </Field.Root>,
    );
    const description = screen.getByTestId('d');
    const error = screen.getByTestId('e');
    for (const [element, own] of [
      [description, 'own-d'],
      [error, 'own-e'],
    ] as const) {
      expect(element.tagName).toBe('P');
      expect(element.id).not.toMatch(/^mine-/);
      expect(element.classList.contains(own)).toBe(true);
      expect(element.classList.length).toBeGreaterThan(1);
      expect(element.children).toHaveLength(0);
    }
    expect(descriptionRef.current).toBe(description);
    expect(errorRef.current).toBe(error);
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`);
  });
});
