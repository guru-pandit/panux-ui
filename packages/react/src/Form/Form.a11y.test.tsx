import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Form } from './Form';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under jest-axe:
 * these assertions prove every documented state renders with no structural violation (names, roles,
 * ARIA validity, the busy state, the describedby wiring of an invalid Field). The contrast of the
 * button glyphs and of the Field error text is gated numerically on the real resolved tokens (Button
 * and Forms rows in `packages/tokens/src/primitives`), and Form adds no colour of its own.
 *
 * `pending`, `success` and `error` are reached by driving a real submit, not by faking attributes;
 * `invalid` is a real blocked submit.
 */
const THEMES = ['light', 'dark', 'contrast'] as const;

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

function Fields() {
  return (
    <>
      <Field.Root required>
        <Field.Label>Email</Field.Label>
        <Field.Description>We only use it to reply.</Field.Description>
        <Input name="email" type="email" />
        <Field.Error />
      </Field.Root>
      <Form.Submit>Send</Form.Submit>
    </>
  );
}

const never = () => new Promise<void>(() => {});

const STATES = {
  idle: <Form.Root onAction={() => {}} aria-label="Contact" />,
  'idle with fields': (
    <Form.Root onAction={() => {}} aria-label="Contact">
      <Fields />
    </Form.Root>
  ),
  'controlled pending': (
    <Form.Root onAction={() => {}} state="pending" aria-label="Contact">
      <Fields />
    </Form.Root>
  ),
  'controlled success': (
    <Form.Root onAction={() => {}} state="success" successLabel="Sent" aria-label="Contact">
      <Fields />
    </Form.Root>
  ),
  'controlled error': (
    <Form.Root onAction={() => {}} state="error" errorLabel="Failed" aria-label="Contact">
      <Fields />
    </Form.Root>
  ),
  'action arm': (
    <Form.Root action="/subscribe" aria-label="Contact">
      <Fields />
    </Form.Root>
  ),
  'asChild form': (
    <Form.Root asChild onAction={() => {}}>
      <form aria-label="Contact">
        <Fields />
      </form>
    </Form.Root>
  ),
  'disabled submit': (
    <Form.Root onAction={() => {}} aria-label="Contact">
      <Form.Submit disabled>Send</Form.Submit>
    </Form.Root>
  ),
} satisfies Record<string, ReactNode>;

describe('Form a11y', () => {
  it.each(
    THEMES.flatMap((theme) => Object.keys(STATES).map((state) => [theme, state] as const)),
  )('has zero axe violations in the %s theme: %s (structural only)', async (theme, state) => {
    const { container } = render(
      <Themed theme={theme}>{STATES[state as keyof typeof STATES]}</Themed>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES)(
    'has zero axe violations after a real submit reaches pending, in the %s theme',
    async (theme) => {
      const user = userEvent.setup();
      const { container } = render(
        <Themed theme={theme}>
          <Form.Root onAction={never} aria-label="Contact" pendingLabel="Sending">
            <Form.Submit>Send</Form.Submit>
          </Form.Root>
        </Themed>,
      );
      await user.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(container.querySelector('form')).toHaveAttribute('data-state', 'pending'));
      expect(container.querySelector('form')).toHaveAttribute('aria-busy', 'true');
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(THEMES)(
    'has zero axe violations after a real submit reaches success, and then error, in the %s theme',
    async (theme) => {
      const user = userEvent.setup();
      let fail = false;
      const { container } = render(
        <Themed theme={theme}>
          <Form.Root
            onAction={() => (fail ? Promise.reject(new Error('no')) : Promise.resolve())}
            aria-label="Contact"
            resetAfter={0}
          >
            <Form.Submit>Send</Form.Submit>
          </Form.Root>
        </Themed>,
      );
      const formElement = () => container.querySelector('form')!;
      await user.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(formElement()).toHaveAttribute('data-state', 'success'));
      expect(await axe(container)).toHaveNoViolations();
      fail = true;
      await user.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(formElement()).toHaveAttribute('data-state', 'error'));
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(THEMES)(
    'has zero axe violations after a real blocked submit leaves the form invalid, in the %s theme',
    async (theme) => {
      const user = userEvent.setup();
      const { container } = render(
        <Themed theme={theme}>
          <Form.Root onAction={() => {}} aria-label="Contact" invalidLabel="Fix the email">
            <Fields />
          </Form.Root>
        </Themed>,
      );
      await user.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(container.querySelector('form')).toHaveAttribute('data-invalid'));
      const input = screen.getByLabelText(/^Email/);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input.getAttribute('aria-describedby')).toMatch(/\S/);
      await act(async () => {});
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(THEMES)(
    'has zero axe violations with an errors map applied from the server, in the %s theme',
    async (theme) => {
      const { container, rerender } = render(
        <Themed theme={theme}>
          <Form.Root onAction={() => {}} aria-label="Contact" errors={{}}>
            <Fields />
          </Form.Root>
        </Themed>,
      );
      rerender(
        <Themed theme={theme}>
          <Form.Root
            onAction={() => {}}
            aria-label="Contact"
            errors={{ email: 'Already registered' }}
            invalidLabel="Fix the email"
          >
            <Fields />
          </Form.Root>
        </Themed>,
      );
      await waitFor(() =>
        expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true'),
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
