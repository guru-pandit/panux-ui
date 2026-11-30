import { configure, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';
import {
  ValidationNumbersExample,
  ValidationOptionalExample,
  ValidationReactHookFormExample,
  ValidationSchemaExample,
} from './ValidationDemos';

// The whole docs suite runs in parallel with other packages; 1 s is too tight for a findBy under load.
configure({ asyncUtilTimeout: 5000 });

vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

// The generic every-demo axe pass (ComponentDemos.a11y.test.tsx) checks each demo at rest.
// These check the states the guide is about: a message shown after a blur and after a submit.
describe('Validation demos, with an error showing: zero axe violations', () => {
  it('ValidationSchemaExample after a blur with an invalid value', async () => {
    const user = userEvent.setup();
    const { container } = render(<ValidationSchemaExample />);
    await user.type(screen.getByLabelText(/^Email/), 'ada');
    await user.tab();
    await waitFor(() => expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true'));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('ValidationNumbersExample and ValidationOptionalExample after their errors show', async () => {
    const user = userEvent.setup();
    const numbers = render(<ValidationNumbersExample />);
    await user.click(screen.getByLabelText(/^Age/));
    await user.tab();
    await waitFor(() => expect(screen.getByLabelText(/^Age/)).toHaveAttribute('aria-invalid', 'true'));
    expect(await axe(numbers.container)).toHaveNoViolations();
    numbers.unmount();
    const optional = render(<ValidationOptionalExample />);
    const [first] = screen.getAllByLabelText(/^Email/);
    await user.click(first as HTMLElement);
    await user.tab();
    await waitFor(() => expect(first).toHaveAttribute('aria-invalid', 'true'));
    expect(await axe(optional.container)).toHaveNoViolations();
  });

  it('ValidationReactHookFormExample after a failed submit', async () => {
    const user = userEvent.setup();
    const { container } = render(<ValidationReactHookFormExample />);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
