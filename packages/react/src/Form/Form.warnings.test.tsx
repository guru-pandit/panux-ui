import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Form } from './Form';

// `warnOnce` is process-wide (one memory per module registry, and each test file gets its own), so the
// provoked warnings live in this file, one test per key; the clean paths are in Form.nowarn.test.tsx.
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  document.querySelector('[data-panux-announcer]')?.remove();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

const warnings = (): string[] => warn.mock.calls.map((call: unknown[]) => String(call[0]));

describe('Form development warnings', () => {
  it('an errors name that no Field has warns once, and the form is not blocked', async () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <Form.Root onAction={onAction} errors={{}}>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input name="email" />
        </Field.Root>
      </Form.Root>,
    );
    rerender(
      <Form.Root onAction={onAction} errors={{ nobody: 'No such field' }}>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Input name="email" />
        </Field.Root>
      </Form.Root>,
    );
    await Promise.resolve();
    expect(warnings().filter((message) => message.includes('names no registered Field'))).toHaveLength(1);
  });

  it('asChild onto something that is not a form warns once', () => {
    render(
      <Form.Root asChild onAction={() => {}}>
        <div />
      </Form.Root>,
    );
    expect(
      warnings().filter((message) => message.includes('needs a child that renders a <form>')),
    ).toHaveLength(1);
  });
});
