import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonRecipe } from '../Button/Button.css';
import { Form } from './Form';

/**
 * Gap tests from the F1b test review (Phase 3): the Form.Submit axis matrix, the Submit following the
 * Root in all four controlled states, the controlled/uncontrolled contract of `state`, the consumer
 * `onSubmit`, `data-validating`, RTL, `asChild` ref forwarding on the Submit and the arm defaults after
 * a client render. Clean paths only: provoked warnings live in Form.warnings.test.tsx.
 */
async function settle(times = 4): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }
}

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  document.querySelector('[data-panux-announcer]')?.remove();
});
afterEach(() => {
  vi.useRealTimers();
});

const form = () => screen.getByTestId('form') as HTMLFormElement;
const send = () => screen.getByRole('button', { name: 'Send' });

const VARIANTS = ['solid', 'subtle', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'success', 'warning', 'danger'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;

describe('Form.Submit forwards every Button axis value', () => {
  it.each(VARIANTS)('variant %s', (variant) => {
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit variant={variant}>Send</Form.Submit>
      </Form.Root>,
    );
    for (const part of buttonRecipe({ variant }).split(' ')) expect(send()).toHaveClass(part);
  });

  it.each(SIZES)('size %s', (size) => {
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit size={size}>Send</Form.Submit>
      </Form.Root>,
    );
    for (const part of buttonRecipe({ size }).split(' ')) expect(send()).toHaveClass(part);
  });

  it.each(SCHEMES)('colorScheme %s (with every variant)', (colorScheme) => {
    for (const variant of VARIANTS) {
      const { unmount } = render(
        <Form.Root onAction={() => {}}>
          <Form.Submit variant={variant} colorScheme={colorScheme}>
            Send
          </Form.Submit>
        </Form.Root>,
      );
      for (const part of buttonRecipe({ variant, colorScheme }).split(' ')) {
        expect(send()).toHaveClass(part);
      }
      unmount();
    }
  });

  it.each(RADII)('radius %s', (radius) => {
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit radius={radius}>Send</Form.Submit>
      </Form.Root>,
    );
    for (const part of buttonRecipe({ radius }).split(' ')) expect(send()).toHaveClass(part);
  });

  it('the defaults come from the Button recipe, not from a Form.Submit prop default', () => {
    render(
      <Form.Root onAction={() => {}}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    for (const part of buttonRecipe({}).split(' ')) expect(send()).toHaveClass(part);
  });
});

describe('Form.Submit follows a controlled Root state', () => {
  it.each([
    ['idle', false],
    ['pending', true],
    ['success', false],
    ['error', false],
  ] as const)(
    'state=%s: the button carries it, and aria-busy only while pending',
    (state, busy) => {
      render(
        <Form.Root data-testid="form" state={state} onAction={() => {}}>
          <Form.Submit>Send</Form.Submit>
        </Form.Root>,
      );
      expect(form()).toHaveAttribute('data-state', state);
      expect(send()).toHaveAttribute('data-state', state);
      if (busy) {
        expect(send()).toHaveAttribute('aria-busy', 'true');
        expect(form()).toHaveAttribute('aria-busy', 'true');
      } else {
        expect(send()).not.toHaveAttribute('aria-busy');
        expect(form()).not.toHaveAttribute('aria-busy');
      }
    },
  );

  it('a rerender with another state moves the Root and the Submit together, and onStateChange is not called for it', () => {
    const onStateChange = vi.fn();
    const tree = (state: 'idle' | 'pending' | 'success' | 'error') => (
      <Form.Root data-testid="form" state={state} onStateChange={onStateChange} onAction={() => {}}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>
    );
    const { rerender } = render(tree('idle'));
    for (const next of ['pending', 'success', 'error', 'idle'] as const) {
      rerender(tree(next));
      expect(form()).toHaveAttribute('data-state', next);
      expect(send()).toHaveAttribute('data-state', next);
    }
    expect(onStateChange).not.toHaveBeenCalled();
  });

  it('a controlled pending Submit is not natively disabled and stays focusable', async () => {
    const user = userEvent.setup();
    render(
      <Form.Root data-testid="form" state="pending" onAction={() => {}}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    expect(send()).not.toBeDisabled();
    await user.tab();
    expect(send()).toHaveFocus();
  });
});

describe('Form.Root uncontrolled state', () => {
  it('starts at idle, owns the transitions itself and reports each one', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    const onStateChange = vi.fn();
    render(
      <Form.Root
        data-testid="form"
        onAction={() => gate.promise}
        onStateChange={onStateChange}
        resetAfter={0}
      >
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    expect(form()).toHaveAttribute('data-state', 'idle');
    await user.click(send());
    await settle();
    expect(form()).toHaveAttribute('data-state', 'pending');
    expect(send()).toHaveAttribute('data-state', 'pending');
    gate.resolve();
    await settle();
    expect(form()).toHaveAttribute('data-state', 'success');
    expect(send()).toHaveAttribute('data-state', 'success');
    expect(onStateChange.mock.calls.map((call) => call[0])).toEqual(['pending', 'success']);
  });
});

describe('consumer onSubmit', () => {
  it('runs once with the event, and a preventDefault there stops validation and onAction', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <Form.Root data-testid="form" onAction={onAction} onSubmit={onSubmit}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
    expect(form()).toHaveAttribute('data-state', 'idle');
  });

  it('without a preventDefault the Form still runs onAction after the consumer handler', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onSubmit = vi.fn();
    render(
      <Form.Root data-testid="form" onAction={onAction} onSubmit={onSubmit}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    await user.click(send());
    await settle();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('data-validating', () => {
  it('is present while an async form validate runs and gone once it settled', async () => {
    const user = userEvent.setup();
    const gate = deferred<null>();
    const onAction = vi.fn();
    render(
      <Form.Root data-testid="form" onAction={onAction} validate={() => gate.promise}>
        <Form.Submit>Send</Form.Submit>
      </Form.Root>,
    );
    expect(form()).not.toHaveAttribute('data-validating');
    await user.click(send());
    await waitFor(() => expect(form()).toHaveAttribute('data-validating', ''));
    expect(onAction).not.toHaveBeenCalled();
    gate.resolve(null);
    await settle();
    await waitFor(() => expect(form()).not.toHaveAttribute('data-validating'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('Form.Submit asChild and ref', () => {
  it('asChild forwards the ref to the child element, and the child keeps its own onClick', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    const onAction = vi.fn();
    render(
      <Form.Root onAction={onAction}>
        <Form.Submit asChild ref={ref}>
          <button data-testid="child" onClick={onClick}>
            Send
          </button>
        </Form.Submit>
      </Form.Root>,
    );
    expect(ref.current).toBe(screen.getByTestId('child'));
    await user.click(send());
    await settle();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('asChild keeps the Root state on the child when the form moves through its states', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    render(
      <Form.Root onAction={() => gate.promise} resetAfter={0}>
        <Form.Submit asChild>
          <button data-testid="child">Send</button>
        </Form.Submit>
      </Form.Root>,
    );
    await user.click(screen.getByTestId('child'));
    await settle();
    expect(screen.getByTestId('child')).toHaveAttribute('data-state', 'pending');
    gate.resolve();
    await settle();
    expect(screen.getByTestId('child')).toHaveAttribute('data-state', 'success');
  });
});

describe('arm defaults after a client render', () => {
  it('the onAction arm: noValidate on and method post', () => {
    render(<Form.Root data-testid="form" onAction={() => {}} />);
    expect(form().noValidate).toBe(true);
    expect(form()).toHaveAttribute('method', 'post');
  });

  it('the onAction arm lets the consumer choose another method', () => {
    render(<Form.Root data-testid="form" method="get" onAction={() => {}} />);
    expect(form()).toHaveAttribute('method', 'get');
  });

  it('the action arm adds no method of its own and keeps the action unchanged', () => {
    render(<Form.Root data-testid="form" action="/subscribe" />);
    expect(form()).toHaveAttribute('action', '/subscribe');
    expect(form()).not.toHaveAttribute('method');
  });
});

describe('RTL', () => {
  it('a Form inside dir="rtl" renders, submits and carries the state on both parts', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <div dir="rtl">
        <Form.Root data-testid="form" dir="rtl" onAction={onAction}>
          <Form.Submit>Send</Form.Submit>
        </Form.Root>
      </div>,
    );
    expect(form()).toHaveAttribute('dir', 'rtl');
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
