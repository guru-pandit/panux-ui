import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldLabel, FieldRoot } from '../Field/Field';
import { FormRoot } from './Form';
import { NamedField, removeAnnouncer, settle } from './formTestUtils';

// Every call is recorded (no once-per-key memory), so each path can be checked on its own.
const warned = vi.hoisted(() => [] as Array<[string, string]>);
vi.mock('../warn/warn', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../warn/warn')>();
  return {
    ...actual,
    warnOnce: (key: string, message: string) => {
      warned.push([key, message]);
    },
  };
});
const warningsFor = (key: string) => warned.filter(([k]) => k === key).map(([, message]) => message);

beforeEach(() => {
  warned.length = 0;
  removeAnnouncer();
});

const send = () => screen.getByRole('button', { name: 'Send' });
const input = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

describe('a control that cannot show a message (read-only) counts as unmapped on every path', () => {
  it('validate: the key warns as unmapped and the block is flagged, never invisible', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot data-testid="form" onAction={onAction} validate={() => ({ email: 'Bad' })}>
        <NamedField name="email" controlProps={{ readOnly: true }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
    expect(input('email')).not.toHaveAttribute('aria-invalid');
    const mine = warningsFor('Form:unmapped-errors');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"email"');
    expect(mine[0]).toContain('read-only');
  });

  it('onAction returned map: ignored with the unmatched warning, the form is not blocked, no focus move', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => ({ email: 'Bad' }));
    render(
      <FormRoot data-testid="form" onAction={onAction} invalidLabel="Fix">
        <NamedField name="email" controlProps={{ readOnly: true }} />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(input('email')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('form')).not.toHaveAttribute('data-invalid');
    expect(document.activeElement).toBe(send());
    expect(warningsFor('Form:unmatched-errors')).toHaveLength(1);
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it('errors prop: ignored with the unmatched warning, the form is not blocked, no focus move', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const ui = (errors: Record<string, string>) => (
      <FormRoot data-testid="form" onAction={onAction} errors={errors}>
        <NamedField name="email" controlProps={{ readOnly: true }} />
        <button type="submit">Send</button>
      </FormRoot>
    );
    const { rerender } = render(ui({}));
    rerender(ui({ email: 'Bad' }));
    await settle();
    expect(input('email')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('form')).not.toHaveAttribute('data-invalid');
    expect(document.body).toHaveFocus();
    const mine = warningsFor('Form:unmatched-errors');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"email"');
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('read-only counts even where the engine still reports willValidate (the rule does not lean on it)', async () => {
    const ui = (errors: Record<string, string>) => (
      <FormRoot onAction={() => {}} errors={errors}>
        <NamedField name="email" controlProps={{ readOnly: true }} />
      </FormRoot>
    );
    const { rerender } = render(ui({}));
    Object.defineProperty(input('email'), 'willValidate', { value: true, configurable: true });
    rerender(ui({ email: 'Bad' }));
    await settle();
    expect(input('email')).not.toHaveAttribute('aria-invalid');
    expect(warningsFor('Form:unmatched-errors')).toHaveLength(1);
  });

  it('a name shared with an editable Field is shown there and is not unmatched', async () => {
    const ui = (errors: Record<string, string>) => (
      <FormRoot onAction={() => {}} errors={errors}>
        <NamedField name="email" label="Locked" controlProps={{ readOnly: true }} />
        <NamedField name="email" label="Open" />
      </FormRoot>
    );
    const { rerender } = render(ui({}));
    rerender(ui({ email: 'Bad' }));
    await settle();
    expect(input('Open')).toHaveAttribute('aria-invalid', 'true');
    expect(input('Locked')).not.toHaveAttribute('aria-invalid');
    expect(input('Open')).toHaveFocus();
    expect(warningsFor('Form:unmatched-errors')).toHaveLength(0);
  });
});

describe('prototype-shaped keys are ordinary data on every path', () => {
  const polluted = () => JSON.parse('{"__proto__":"x","constructor":"y","email":"z"}') as Record<string, string>;
  const untouched = () => {
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(({} as Record<string, unknown>).email).toBeUndefined();
    expect(({} as Record<string, unknown>).constructor).toBe(Object);
  };

  it('errors prop: email shows, __proto__ and constructor are unmatched', async () => {
    const ui = (errors: Record<string, string>) => (
      <FormRoot onAction={() => {}} errors={errors}>
        <NamedField name="email" />
      </FormRoot>
    );
    const { rerender } = render(ui({}));
    rerender(ui(polluted()));
    await settle();
    expect(screen.getByTestId('error-email')).toHaveTextContent('z');
    const mine = warningsFor('Form:unmatched-errors');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"__proto__"');
    expect(mine[0]).toContain('"constructor"');
    untouched();
  });

  it('a resolved onAction map: email shows, __proto__ and constructor are unmatched', async () => {
    const user = userEvent.setup();
    render(
      <FormRoot onAction={async () => polluted()}>
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(screen.getByTestId('error-email')).toHaveTextContent('z');
    const mine = warningsFor('Form:unmatched-errors');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"__proto__"');
    expect(mine[0]).toContain('"constructor"');
    untouched();
  });

  it('the validate result: email shows, __proto__ and constructor are unmapped (the submit is blocked)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} validate={polluted}>
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('error-email')).toHaveTextContent('z');
    const mine = warningsFor('Form:unmapped-errors');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"__proto__"');
    expect(mine[0]).toContain('"constructor"');
    untouched();
  });
});

describe('a controlled Field invalid (documented behaviour)', () => {
  it('invalid={true} with no way to clear it blocks every submit', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot data-testid="form" onAction={onAction}>
        <FieldRoot invalid>
          <FieldLabel>Name</FieldLabel>
          <FieldControl name="name" />
        </FieldRoot>
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
  });

  it('a prop that follows onInvalidChange does not block the submit (the run reports valid and the prop clears)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    function Controlled() {
      const [invalid, setInvalid] = useState(true);
      return (
        <FormRoot data-testid="form" onAction={onAction}>
          <FieldRoot invalid={invalid} onInvalidChange={setInvalid}>
            <FieldLabel>Name</FieldLabel>
            <FieldControl name="name" />
          </FieldRoot>
          <button type="submit">Send</button>
        </FormRoot>
      );
    }
    render(<Controlled />);
    await user.click(send());
    await settle();
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('form')).not.toHaveAttribute('data-invalid');
  });
});
