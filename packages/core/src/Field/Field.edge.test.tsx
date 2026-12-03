import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, createRef, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
  type FieldFormSeam,
  type FieldHandle,
  type FieldRootProps,
} from './Field';
import { deferred, removeAnnouncer, settle } from './fieldTestUtils';

/**
 * Edge behaviours of the validation engine and of the parts that the main
 * suites do not pin: races, seam churn, two Fields in one form, IME corner
 * cases, handler ordering and the consumer `aria-describedby` / `asChild` merge.
 * Real timers throughout (no fake-timer state to leak).
 */

beforeEach(() => {
  removeAnnouncer();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function Harness({
  controlProps,
  errorChildren,
  form,
  ...root
}: Omit<FieldRootProps, 'children'> & {
  controlProps?: Parameters<typeof FieldControl>[0];
  errorChildren?: ReactNode;
  form?: boolean;
}) {
  const field = (
    <FieldRoot data-testid="root" {...root}>
      <FieldLabel>Email</FieldLabel>
      <FieldError>{errorChildren}</FieldError>
      <FieldControl {...controlProps} />
    </FieldRoot>
  );
  return form ? <form data-testid="form">{field}</form> : field;
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;
const root = () => screen.getByTestId('root');

function createSeam() {
  const registered: FieldHandle[] = [];
  const unregistered: FieldHandle[] = [];
  const make = (): FieldFormSeam => ({
    announcementsSuppressed: false,
    // The stand-in Form owns the one <form> of the test document.
    formElement: () => document.querySelector('form'),
    notify() {},
    register(handle) {
      registered.push(handle);
      return () => {
        unregistered.push(handle);
      };
    },
  });
  const live = () => registered.filter((handle) => !unregistered.includes(handle));
  return { make, registered, unregistered, live };
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Field engine edges (%s)', (_name, wrap) => {
  describe('onInvalidChange fires when it should, never on mount', () => {
    it.each([
      ['uncontrolled', {}],
      ['controlled invalid with Error children', { invalid: true, errorChildren: 'No' }],
      ['controlled valid', { invalid: false }],
    ])('is not called on mount: %s', async (_label, props) => {
      const onInvalidChange = vi.fn();
      render(wrap(<Harness onInvalidChange={onInvalidChange} {...props} />));
      await settle();
      expect(onInvalidChange).not.toHaveBeenCalled();
    });

    it('is not called when the controlled prop itself changes', async () => {
      const onInvalidChange = vi.fn();
      const ui = (invalid: boolean) =>
        wrap(<Harness invalid={invalid} onInvalidChange={onInvalidChange} errorChildren="No" />);
      const { rerender } = render(ui(false));
      rerender(ui(true));
      rerender(ui(false));
      await settle();
      expect(onInvalidChange).not.toHaveBeenCalled();
    });

    it('is called once per transition, not once per validation run', async () => {
      const onInvalidChange = vi.fn();
      render(wrap(<Harness onInvalidChange={onInvalidChange} validate={() => 'Bad'} />));
      await userEvent.click(input());
      await userEvent.tab();
      await userEvent.click(input());
      await userEvent.tab();
      await userEvent.click(input());
      await userEvent.tab();
      expect(onInvalidChange.mock.calls).toEqual([[true]]);
    });

    it('a controlled prop that flips to invalid while a run is pending keeps showing the prop and reports the valid result once', async () => {
      const onInvalidChange = vi.fn();
      const pending = deferred();
      const ui = (invalid: boolean) =>
        wrap(
          <Harness
            invalid={invalid}
            onInvalidChange={onInvalidChange}
            validate={() => pending.promise}
            errorChildren="Server says no"
          />,
        );
      const { rerender } = render(ui(false));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-validating');
      rerender(ui(true));
      expect(root()).toHaveAttribute('data-invalid');
      await act(async () => pending.resolve(null));
      await settle();
      // The engine reports what it found; the displayed state still follows the prop.
      expect(onInvalidChange.mock.calls).toEqual([[false]]);
      expect(root()).toHaveAttribute('data-invalid');
      expect(root()).not.toHaveAttribute('data-validating');
    });

    it('a form reset on a controlled field reports false and leaves the displayed state to the prop', async () => {
      const onInvalidChange = vi.fn();
      render(wrap(<Harness form invalid onInvalidChange={onInvalidChange} errorChildren="No" />));
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      expect(onInvalidChange.mock.calls).toEqual([[false]]);
      expect(root()).toHaveAttribute('data-invalid');
    });
  });

  describe('races', () => {
    it('a blur during a pending run supersedes it: the first result is ignored, validating lasts until the newest run lands', async () => {
      const runs = [deferred(), deferred()];
      const signals: AbortSignal[] = [];
      let call = 0;
      render(
        wrap(
          <Harness
            validate={(_value, { signal }) => {
              signals.push(signal);
              return runs[call++]!.promise;
            }}
          />,
        ),
      );
      await userEvent.click(input());
      await userEvent.tab();
      await userEvent.click(input());
      await userEvent.tab();
      expect(signals).toHaveLength(2);
      expect(signals[0]!.aborted).toBe(true);
      expect(signals[1]!.aborted).toBe(false);
      // The older run lands first, with a failure: it must change nothing, not even the validating flag.
      await act(async () => runs[0]!.resolve('stale failure'));
      await settle();
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(root()).toHaveAttribute('data-validating');
      await act(async () => runs[1]!.resolve('Fresh failure'));
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
      expect(root()).not.toHaveAttribute('data-validating');
      expect(screen.getByText('Fresh failure')).toBeInTheDocument();
      expect(screen.queryByText('stale failure')).toBeNull();
    });

    it('a rejected stale run does not clear the validating flag of the newer run', async () => {
      const runs = [deferred(), deferred()];
      let call = 0;
      render(wrap(<Harness validate={() => runs[call++]!.promise} />));
      await userEvent.click(input());
      await userEvent.tab();
      await userEvent.click(input());
      await userEvent.tab();
      await act(async () => runs[0]!.reject(new Error('network')));
      await settle();
      expect(root()).toHaveAttribute('data-validating');
      await act(async () => runs[1]!.resolve(null));
      await settle();
      expect(root()).not.toHaveAttribute('data-validating');
    });

    it('a rerender with a new validator uses it on the next run (no stale closure)', async () => {
      const first = vi.fn(() => 'first');
      const second = vi.fn(() => 'second');
      const { rerender } = render(wrap(<Harness validate={first} />));
      rerender(wrap(<Harness validate={second} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(first).not.toHaveBeenCalled();
      expect(second).toHaveBeenCalledTimes(1);
      expect(screen.getByText('second')).toBeInTheDocument();
    });

    it('a control that becomes disabled mid-run is not validated again, and the pending result still lands', async () => {
      const pending = deferred();
      const validate = vi.fn(() => pending.promise);
      const { rerender } = render(wrap(<Harness validate={validate} />));
      await userEvent.click(input());
      await userEvent.tab();
      rerender(wrap(<Harness validate={validate} disabled />));
      fireEvent.blur(input());
      expect(validate).toHaveBeenCalledTimes(1);
      await act(async () => pending.resolve('Taken'));
      await settle();
      expect(root()).toHaveAttribute('data-invalid');
    });
  });

  describe('Field to Form seam: churn and handles', () => {
    it('a new register identity moves the registration: the old handle is released, exactly one is live', () => {
      const { make, registered, unregistered, live } = createSeam();
      const ui = (seam: FieldFormSeam) =>
        wrap(
          <FieldFormContext.Provider value={seam}>
            <Harness controlProps={{ name: 'a' }} />
          </FieldFormContext.Provider>,
        );
      const { rerender } = render(ui(make()));
      expect(live()).toHaveLength(1);
      const first = live()[0]!;
      rerender(ui(make()));
      expect(live()).toHaveLength(1);
      expect(live()[0]).not.toBe(first);
      expect(unregistered).toContain(first);
      expect(registered.length).toBeGreaterThanOrEqual(2);
    });

    it('a rerender with the same seam does not re-register', () => {
      const { make, registered } = createSeam();
      const seam = make();
      const ui = (text: string) =>
        wrap(
          <FieldFormContext.Provider value={seam}>
            <Harness controlProps={{ name: 'a' }} errorChildren={text} />
          </FieldFormContext.Provider>,
        );
      const { rerender } = render(ui('one'));
      const count = registered.length;
      rerender(ui('two'));
      rerender(ui('three'));
      expect(registered).toHaveLength(count);
    });

    it('removing the Form unregisters, and a swapped control registers its own element', () => {
      const { make, live } = createSeam();
      const seam = make();
      const ui = (key: string, withSeam: boolean) => {
        const field = (
          <FieldRoot>
            <FieldLabel>L</FieldLabel>
            <FieldControl key={key} data-testid={key} name={key} />
          </FieldRoot>
        );
        return wrap(
          withSeam ? (
            <FieldFormContext.Provider value={seam}>{field}</FieldFormContext.Provider>
          ) : (
            field
          ),
        );
      };
      const { rerender } = render(ui('one', true));
      expect(live()).toHaveLength(1);
      expect(live()[0]!.element()).toBe(screen.getByTestId('one'));
      rerender(ui('two', true));
      expect(live()).toHaveLength(1);
      expect(live()[0]!.element()).toBe(screen.getByTestId('two'));
      expect(live()[0]!.name).toBe('two');
      rerender(ui('two', false));
      expect(live()).toHaveLength(0);
    });

    it('a superseded validate("submit") resolves to the FINAL run result (first run null, second run "Bad" -> false)', async () => {
      const { make, live } = createSeam();
      const runs = [deferred(), deferred()];
      let call = 0;
      render(
        wrap(
          <FieldFormContext.Provider value={make()}>
            <Harness validate={() => runs[call++]!.promise} controlProps={{ name: 'a' }} />
          </FieldFormContext.Provider>,
        ),
      );
      let first: boolean | undefined;
      let result: Promise<boolean> | undefined;
      act(() => {
        result = live()[0]!.validate('submit');
      });
      void result!.then((value) => {
        first = value;
      });
      fireEvent.blur(input());
      // The older run lands first and is valid; it must not report that to the Form.
      await act(async () => runs[0]!.resolve(null));
      await settle();
      expect(first).toBeUndefined();
      await act(async () => runs[1]!.resolve('Bad'));
      await settle();
      await expect(result).resolves.toBe(false);
      expect(root()).toHaveAttribute('data-invalid');
    });

    it('a superseded validate("submit") never hangs when the field resets or unmounts before the newer run lands', async () => {
      const { make, live } = createSeam();
      const runs = [deferred(), deferred()];
      let call = 0;
      const view = render(
        wrap(
          <FieldFormContext.Provider value={make()}>
            <Harness validate={() => runs[call++]!.promise} controlProps={{ name: 'a' }} />
          </FieldFormContext.Provider>,
        ),
      );
      let result: Promise<boolean> | undefined;
      act(() => {
        result = live()[0]!.validate('submit');
      });
      fireEvent.blur(input());
      await act(async () => runs[0]!.resolve('Bad'));
      view.unmount();
      await expect(result).resolves.toBe(true);
    });

    it('validate("submit") after unmount resolves and logs no error', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { make, live } = createSeam();
      const view = render(
        wrap(
          <FieldFormContext.Provider value={make()}>
            <Harness validate={() => 'Bad'} controlProps={{ name: 'a' }} />
          </FieldFormContext.Provider>,
        ),
      );
      const handle = live()[0]!;
      view.unmount();
      let result: boolean | undefined;
      await act(async () => {
        result = await handle.validate('submit');
      });
      expect(typeof result).toBe('boolean');
      expect(errors).not.toHaveBeenCalled();
    });

    it('a reset while validate("submit") is pending resolves it and leaves the field valid', async () => {
      const { make, live } = createSeam();
      const pending = deferred();
      render(
        wrap(
          <FieldFormContext.Provider value={make()}>
            <Harness validate={() => pending.promise} controlProps={{ name: 'a' }} />
          </FieldFormContext.Provider>,
        ),
      );
      let result: Promise<boolean> | undefined;
      act(() => {
        result = live()[0]!.validate('submit');
      });
      expect(root()).toHaveAttribute('data-validating');
      act(() => live()[0]!.reset());
      await act(async () => pending.resolve('late'));
      await settle();
      await expect(result).resolves.toEqual(expect.any(Boolean));
      expect(root()).not.toHaveAttribute('data-invalid');
      expect(root()).not.toHaveAttribute('data-validating');
    });
  });

  describe('two Fields in one form', () => {
    function TwoFields({ seam }: { seam?: FieldFormSeam }) {
      const fields = (
        <form data-testid="form">
          <FieldRoot data-testid="one" validate={(v) => (v === '' ? 'Required one' : null)}>
            <FieldLabel>One</FieldLabel>
            <FieldError />
            <FieldControl name="one" />
          </FieldRoot>
          <FieldRoot data-testid="two" validate={(v) => (v === '' ? 'Required two' : null)}>
            <FieldLabel>Two</FieldLabel>
            <FieldError />
            <FieldControl name="two" />
          </FieldRoot>
        </form>
      );
      return seam ? (
        <FieldFormContext.Provider value={seam}>{fields}</FieldFormContext.Provider>
      ) : (
        fields
      );
    }

    it('a submit validates both, each with its own message; a reset clears both', async () => {
      render(wrap(<TwoFields />));
      fireEvent.submit(screen.getByTestId('form'));
      await settle();
      expect(screen.getByTestId('one')).toHaveAttribute('data-invalid');
      expect(screen.getByTestId('two')).toHaveAttribute('data-invalid');
      expect(screen.getByText('Required one')).toBeInTheDocument();
      expect(screen.getByText('Required two')).toBeInTheDocument();
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      expect(screen.getByTestId('one')).not.toHaveAttribute('data-invalid');
      expect(screen.getByTestId('two')).not.toHaveAttribute('data-invalid');
    });

    it('fixing one field leaves the other invalid (the engines are independent)', async () => {
      render(wrap(<TwoFields />));
      fireEvent.submit(screen.getByTestId('form'));
      await settle();
      const [one] = screen.getAllByRole('textbox');
      await userEvent.type(one!, 'x');
      expect(screen.getByTestId('one')).not.toHaveAttribute('data-invalid');
      expect(screen.getByTestId('two')).toHaveAttribute('data-invalid');
    });

    it('registers two distinct live handles with their own names and elements', () => {
      const { make, live } = createSeam();
      render(wrap(<TwoFields seam={make()} />));
      const handles = live();
      expect(handles.map((handle) => handle.name).sort()).toEqual(['one', 'two']);
      expect(new Set(handles.map((handle) => handle.element())).size).toBe(2);
    });
  });

  describe('IME corner cases', () => {
    it('compositionend without a change still validates once, with the current value', async () => {
      const validate = vi.fn(() => null);
      render(
        wrap(
          <Harness validate={validate} validateOn="change" controlProps={{ defaultValue: 'ka' }} />,
        ),
      );
      fireEvent.compositionStart(input());
      fireEvent.compositionEnd(input());
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate).toHaveBeenLastCalledWith('ka', expect.anything());
    });

    it('compositionend does not validate a valid field when validateOn is blur', async () => {
      const validate = vi.fn(() => null);
      render(wrap(<Harness validate={validate} />));
      fireEvent.compositionStart(input());
      fireEvent.compositionEnd(input());
      await settle();
      expect(validate).not.toHaveBeenCalled();
    });

    it('compositionend re-validates a field that already shows invalid, whatever validateOn is', async () => {
      const validate = vi.fn((v: string) => (v.length < 2 ? 'Short' : null));
      render(wrap(<Harness validate={validate} />));
      await userEvent.click(input());
      await userEvent.tab();
      expect(root()).toHaveAttribute('data-invalid');
      validate.mockClear();
      fireEvent.compositionStart(input());
      fireEvent.change(input(), { target: { value: 'ka' } });
      expect(validate).not.toHaveBeenCalled();
      fireEvent.compositionEnd(input());
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(root()).not.toHaveAttribute('data-invalid');
    });

    it('a blur in the middle of a composition ends the guard: the next change validates', async () => {
      const validate = vi.fn(() => null);
      render(wrap(<Harness validate={validate} validateOn="change" />));
      fireEvent.compositionStart(input());
      fireEvent.blur(input());
      fireEvent.change(input(), { target: { value: 'a' } });
      await settle();
      expect(validate).toHaveBeenCalledTimes(1);
    });

    it('the consumer composition handlers still run', () => {
      const onCompositionStart = vi.fn();
      const onCompositionEnd = vi.fn();
      render(wrap(<Harness controlProps={{ onCompositionStart, onCompositionEnd }} />));
      fireEvent.compositionStart(input());
      fireEvent.compositionEnd(input());
      expect(onCompositionStart).toHaveBeenCalledTimes(1);
      expect(onCompositionEnd).toHaveBeenCalledTimes(1);
    });
  });
});

describe('handler order on the control', () => {
  it('runs the consumer handler before the engine validates (blur, change, focus passthrough)', async () => {
    const order: string[] = [];
    render(
      <FieldRoot
        validateOn="change"
        validate={() => {
          order.push('validate');
          return null;
        }}
      >
        <FieldLabel>L</FieldLabel>
        <FieldControl
          onFocus={() => order.push('focus')}
          onChange={() => order.push('onChange')}
          onValueChange={() => order.push('onValueChange')}
          onBlur={() => order.push('blur')}
        />
      </FieldRoot>,
    );
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: 'a' } });
    await settle();
    fireEvent.blur(input());
    await settle();
    expect(order).toEqual(['focus', 'onChange', 'onValueChange', 'validate', 'blur']);
  });

  it('an asChild control runs the child handler, then the consumer handler, then the engine', async () => {
    const order: string[] = [];
    render(
      <FieldRoot
        validate={() => {
          order.push('validate');
          return null;
        }}
      >
        <FieldLabel>L</FieldLabel>
        <FieldControl asChild onBlur={() => order.push('consumer')}>
          <input onBlur={() => order.push('child')} />
        </FieldControl>
      </FieldRoot>,
    );
    fireEvent.blur(input());
    await settle();
    expect(order).toEqual(['child', 'consumer', 'validate']);
  });

  it('an asChild control still validates on change and composition with child handlers present', async () => {
    const childChange = vi.fn();
    const validate = vi.fn(() => null);
    render(
      <FieldRoot validateOn="change" validate={validate}>
        <FieldLabel>L</FieldLabel>
        <FieldControl asChild>
          <input onChange={childChange} />
        </FieldControl>
      </FieldRoot>,
    );
    fireEvent.change(input(), { target: { value: 'a' } });
    await settle();
    expect(childChange).toHaveBeenCalledTimes(1);
    expect(validate).toHaveBeenCalledTimes(1);
  });
});

describe('asChild parts merge className, style, handlers and refs onto the child', () => {
  it('Field Label, Description and Error', () => {
    const clicks: string[] = [];
    const refs = {
      label: createRef<HTMLElement>(),
      description: createRef<HTMLElement>(),
      error: createRef<HTMLElement>(),
    };
    const childRefs = {
      label: createRef<HTMLElement>(),
      description: createRef<HTMLElement>(),
      error: createRef<HTMLElement>(),
    };
    render(
      <FieldRoot invalid>
        <FieldLabel
          asChild
          ref={refs.label as never}
          className="part"
          style={{ color: 'red' }}
          onClick={() => clicks.push('label-part')}
        >
          <label
            ref={childRefs.label as never}
            data-testid="label"
            className="own"
            style={{ margin: 1 }}
            onClick={() => clicks.push('label-child')}
          >
            L
          </label>
        </FieldLabel>
        <FieldDescription
          asChild
          ref={refs.description as never}
          className="part"
          onClick={() => clicks.push('description-part')}
        >
          <p
            ref={childRefs.description as never}
            data-testid="description"
            className="own"
            onClick={() => clicks.push('description-child')}
          >
            D
          </p>
        </FieldDescription>
        <FieldError
          asChild
          ref={refs.error as never}
          className="part"
          onClick={() => clicks.push('error-part')}
        >
          <p
            ref={childRefs.error as never}
            data-testid="error"
            className="own"
            onClick={() => clicks.push('error-child')}
          >
            E
          </p>
        </FieldError>
        <FieldControl />
      </FieldRoot>,
    );
    for (const name of ['label', 'description', 'error'] as const) {
      const element = screen.getByTestId(name);
      expect(element).toHaveClass('part', 'own');
      expect(refs[name].current).toBe(element);
      expect(childRefs[name].current).toBe(element);
      fireEvent.click(element);
    }
    expect(screen.getByTestId('label')).toHaveStyle({ color: 'rgb(255, 0, 0)', margin: '1px' });
    // The child handler first, then the part's own: both run exactly once.
    expect(clicks).toEqual([
      'label-child',
      'label-part',
      'description-child',
      'description-part',
      'error-child',
      'error-part',
    ]);
  });

  it('Fieldset Root, Legend, Description and Error', () => {
    const clicks: string[] = [];
    const refs = {
      root: createRef<HTMLElement>(),
      legend: createRef<HTMLElement>(),
      description: createRef<HTMLElement>(),
      error: createRef<HTMLElement>(),
    };
    render(
      <FieldsetRoot
        asChild
        invalid
        ref={refs.root as never}
        className="part"
        onClick={() => clicks.push('root-part')}
      >
        <div
          role="group"
          aria-label="g"
          data-testid="root"
          className="own"
          onClick={() => clicks.push('root-child')}
        >
          <FieldsetLegend asChild ref={refs.legend as never} className="part">
            <span data-testid="legend" className="own">
              Legend
            </span>
          </FieldsetLegend>
          <FieldsetDescription asChild ref={refs.description as never} className="part">
            <p data-testid="description" className="own">
              D
            </p>
          </FieldsetDescription>
          <FieldsetError asChild ref={refs.error as never} className="part">
            <p data-testid="error" className="own">
              E
            </p>
          </FieldsetError>
        </div>
      </FieldsetRoot>,
    );
    for (const name of ['root', 'legend', 'description', 'error'] as const) {
      const element = screen.getByTestId(name);
      expect(element).toHaveClass('part', 'own');
      expect(refs[name].current).toBe(element);
      expect(element).toHaveAttribute('data-invalid');
    }
    fireEvent.click(screen.getByTestId('root'));
    expect(clicks).toEqual(['root-child', 'root-part']);
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute(
      'aria-describedby',
      `${screen.getByTestId('description').id} ${screen.getByTestId('error').id}`,
    );
  });
});

describe('consumer aria-describedby, aria-labelledby and id handling', () => {
  it.each([[''], ['   ']])(
    'an empty consumer aria-describedby (%j) adds nothing and leaves no attribute',
    (value) => {
      const { rerender } = render(
        <FieldRoot>
          <FieldLabel>L</FieldLabel>
          <FieldControl aria-describedby={value} />
        </FieldRoot>,
      );
      expect(input()).not.toHaveAttribute('aria-describedby');
      rerender(
        <FieldRoot>
          <FieldLabel>L</FieldLabel>
          <FieldDescription>D</FieldDescription>
          <FieldControl aria-describedby={value} />
        </FieldRoot>,
      );
      expect(input().getAttribute('aria-describedby')).toBe(screen.getByText('D').id);
    },
  );

  it('an empty consumer aria-labelledby does not leak into the list a non-label Label adds', () => {
    render(
      <FieldRoot>
        <FieldLabel asChild>
          <span data-testid="name">Name</span>
        </FieldLabel>
        <FieldControl aria-labelledby="" />
      </FieldRoot>,
    );
    expect(input().getAttribute('aria-labelledby')).toBe(screen.getByTestId('name').id);
  });

  it('a consumer id and consumer describedby ids come first, and a described field with a Fieldset keeps its own ids', () => {
    render(
      <FieldsetRoot aria-describedby="outer">
        <FieldRoot invalid>
          <FieldLabel>L</FieldLabel>
          <FieldDescription>D</FieldDescription>
          <FieldError>E</FieldError>
          <FieldControl id="mine" aria-describedby="a b" />
        </FieldRoot>
      </FieldsetRoot>,
    );
    expect(input()).toHaveAttribute('id', 'mine');
    expect(screen.getByText('L')).toHaveAttribute('for', 'mine');
    expect(input().getAttribute('aria-describedby')).toBe(
      `a b ${screen.getByText('D').id} ${screen.getByText('E').id}`,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-describedby', 'outer');
  });
});

describe('Fieldset and disabled', () => {
  it('an asChild legend is exempt from the group disabled; the controls outside it are not', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend asChild>
          <legend>
            <FieldRoot>
              <FieldLabel>In legend</FieldLabel>
              <FieldControl />
            </FieldRoot>
          </legend>
        </FieldsetLegend>
        <FieldRoot>
          <FieldLabel>Outside</FieldLabel>
          <FieldControl />
        </FieldRoot>
      </FieldsetRoot>,
    );
    expect(screen.getByLabelText('In legend')).toBeEnabled();
    expect(screen.getByLabelText('In legend')).not.toHaveAttribute('data-disabled');
    expect(screen.getByLabelText('Outside')).toBeDisabled();
    expect(screen.getByLabelText('Outside')).toHaveAttribute('data-disabled');
  });

  it('a disabled and invalid group carries both states on every part and still describes itself with the error', () => {
    render(
      <FieldsetRoot disabled invalid>
        <FieldsetLegend>Legend</FieldsetLegend>
        <FieldsetDescription>Help</FieldsetDescription>
        <FieldsetError>Pick one</FieldsetError>
      </FieldsetRoot>,
    );
    const group = screen.getByRole('group');
    expect(group).toBeDisabled();
    for (const element of [
      group,
      screen.getByText('Legend'),
      screen.getByText('Help'),
      screen.getByText('Pick one'),
    ]) {
      expect(element).toHaveAttribute('data-invalid');
      expect(element).toHaveAttribute('data-disabled');
    }
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group.getAttribute('aria-describedby')).toBe(
      `${screen.getByText('Help').id} ${screen.getByText('Pick one').id}`,
    );
  });

  it('an empty consumer aria-describedby on the group adds nothing', () => {
    render(
      <FieldsetRoot aria-describedby="">
        <FieldsetLegend>Legend</FieldsetLegend>
      </FieldsetRoot>,
    );
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-describedby');
  });

  it('a Field that is disabled inside an enabled group stays disabled, and a group that re-enables enables it', () => {
    const ui = (disabled: boolean) => (
      <FieldsetRoot disabled={disabled}>
        <FieldRoot>
          <FieldLabel>L</FieldLabel>
          <FieldControl />
        </FieldRoot>
      </FieldsetRoot>
    );
    const { rerender } = render(ui(true));
    expect(input()).toBeDisabled();
    rerender(ui(false));
    expect(input()).toBeEnabled();
    expect(input()).not.toHaveAttribute('data-disabled');
  });
});
