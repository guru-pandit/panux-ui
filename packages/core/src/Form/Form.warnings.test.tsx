import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldLabel, FieldRoot } from '../Field/Field';
import { FormRoot, type FormValidator } from './Form';
import { NamedField, removeAnnouncer, settle } from './formTestUtils';

// `warnOnce` is process-wide, and the `errors` prop and the returned map share one key, so this file
// keeps its own once-per-key memory and clears it before each test; the clean paths live in
// Form.nowarn.test.tsx.
const seenKeys = vi.hoisted(() => new Set<string>());
vi.mock('../warn/warn', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../warn/warn')>();
  return {
    ...actual,
    warnOnce: (key: string, message: string) => {
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      console.warn(`[panux-ui] ${message}`);
    },
  };
});
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  seenKeys.clear();
  removeAnnouncer();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

const send = () => screen.getByRole('button', { name: 'Send' });
const warnings = () => warn.mock.calls.map((call: unknown[]) => String(call[0]));

describe('Form development warnings', () => {
  it('a validate key that names no Field blocks the submit, warns once and names the key and the refine fix', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const validate: FormValidator = () => ({ ghost: 'Nobody home', '': 'Form level' });
    render(
      <FormRoot data-testid="form" onAction={onAction} validate={validate} invalidLabel="Fix">
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    await user.click(send());
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByTestId('form')).toHaveAttribute('data-invalid');
    // Focus does not move for an unmapped key.
    expect(document.activeElement).toBe(send());
    const mine = warnings().filter((message: string) => message.includes('names no registered Field'));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"ghost"');
    expect(mine[0]).toContain('refine');
  });

  it('a returned map that names no Field warns (unmatched, as the errors prop does) and does not block', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => ({ nothing: 'x' }));
    render(
      <FormRoot data-testid="form" onAction={onAction}>
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('form')).toHaveAttribute('data-state', 'idle');
    // Nobody can see the message, and it must not leave the form flagged invalid for no visible reason.
    expect(screen.getByTestId('form')).not.toHaveAttribute('data-invalid');
    const mine = warnings().filter((message: string) => message.includes('map `onAction` returned names no registered Field'));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"nothing"');
    // The next submit is not blocked either.
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it('the key "" of the errors prop is ignored silently', async () => {
    const { rerender } = render(
      <FormRoot onAction={() => {}} errors={{}}>
        <NamedField name="email" />
      </FormRoot>,
    );
    rerender(
      <FormRoot onAction={() => {}} errors={{ '': 'Form level' }}>
        <NamedField name="email" />
      </FormRoot>,
    );
    await settle();
    expect(warnings().filter((message: string) => message.includes('names no registered Field'))).toHaveLength(0);
  });

  it('the errors prop with an unmatched name warns once and ignores it', async () => {
    const { rerender } = render(
      <FormRoot onAction={() => {}} errors={{}}>
        <NamedField name="email" />
      </FormRoot>,
    );
    rerender(
      <FormRoot onAction={() => {}} errors={{ ghost: 'Nobody home' }}>
        <NamedField name="email" />
      </FormRoot>,
    );
    await settle();
    const mine = warnings().filter((message: string) => message.includes('`errors` prop names no registered Field'));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('"ghost"');
  });

  it('a validate that throws warns once and fails open', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot
        onAction={onAction}
        validate={() => {
          throw new Error('boom');
        }}
      >
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(warnings().filter((message: string) => message.includes('validate threw'))).toHaveLength(1);
  });

  it('a validate rejection counts as a throw (fails open)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} validate={() => Promise.reject(new Error('boom'))}>
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('an empty message from validate warns once and is ignored (fails open for that field)', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <FormRoot onAction={onAction} validate={() => ({ email: '' })}>
        <NamedField name="email" />
        <button type="submit">Send</button>
      </FormRoot>,
    );
    await user.click(send());
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(warnings().filter((message: string) => message.includes('empty or non-string'))).toHaveLength(1);
  });

  it('asChild onto something that is not a form warns once', () => {
    render(
      <FormRoot asChild onAction={() => {}}>
        <div data-testid="not-form">
          <FieldRoot>
            <FieldLabel>x</FieldLabel>
            <FieldControl name="x" />
          </FieldRoot>
        </div>
      </FormRoot>,
    );
    expect(warnings().filter((message: string) => message.includes('needs a child that renders a <form>'))).toHaveLength(1);
  });
});
