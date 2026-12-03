import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldComposeValidatorsExample, FieldSchemaValidationExample } from './FieldDemos';
import {
  ValidationAsyncExample,
  ValidationChoiceExample,
  ValidationComposeExample,
  ValidationMessagesExample,
  ValidationNativeFirstExample,
  ValidationNumbersExample,
  ValidationOptionalExample,
  ValidationReactHookFormExample,
  ValidationSchemaExample,
} from './ValidationDemos';

// `Example` renders its Code tab through Shiki; mock it as the other demo tests do.
// The whole docs suite runs in parallel with other packages; 1 s is too tight for a findBy under load.
configure({ asyncUtilTimeout: 5000 });

vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

afterEach(() => {
  errorSpy.mockClear();
  warnSpy.mockClear();
});

/** The readout paragraph that contains this text (its text is split by <code> elements). */
function readoutOf(text: string): HTMLElement {
  return screen.getByText((_, element) => element?.tagName === 'P' && (element.textContent ?? '').includes(text));
}

function expectNoConsoleNoise() {
  expect(errorSpy).not.toHaveBeenCalled();
  expect(warnSpy).not.toHaveBeenCalled();
}

/** The Field.Error element of the control with this name, or null while it shows nothing. */
function errorOf(control: HTMLElement): string | null {
  const ids = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  for (const id of ids) {
    const node = document.getElementById(id);
    if (node && id.endsWith('-error')) {
      return node.textContent;
    }
  }
  return null;
}

describe('ValidationSchemaExample (zod in a real Field)', () => {
  it('shows the zod message after a blur with an invalid value and clears it when the value is valid', async () => {
    const user = userEvent.setup();
    render(<ValidationSchemaExample />);
    const input = screen.getByLabelText(/^Email/);
    await user.type(input, 'ada');
    expect(screen.queryByText('Enter an address like ada@example.com.')).toBeNull();
    await user.tab();
    expect(
      await screen.findByText('Enter an address like ada@example.com.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await user.type(input, '@example.com');
    await waitFor(() => expect(input).not.toHaveAttribute('aria-invalid'));
    expectNoConsoleNoise();
  });
});

describe('ValidationNumbersExample (toInput and the coerce gotcha)', () => {
  it('toInput: Number validates the number and the zod number message', async () => {
    const user = userEvent.setup();
    render(<ValidationNumbersExample />);
    const age = screen.getByLabelText(/^Age/);
    await user.click(age);
    await user.tab();
    await waitFor(() => expect(errorOf(age)).toBe('You must be 18 or older.'));
    await user.clear(age);
    await user.type(age, 'abc');
    await user.tab();
    await waitFor(() => expect(errorOf(age)).toBe('Enter a number.'));
    await user.clear(age);
    await user.type(age, '21');
    await user.tab();
    await waitFor(() => expect(age).not.toHaveAttribute('aria-invalid'));
    expectNoConsoleNoise();
  });

  it('z.coerce.number() accepts the empty string as 0 while the toInput variant rejects it', async () => {
    const user = userEvent.setup();
    render(<ValidationNumbersExample />);
    const [coerced, strict] = screen.getAllByLabelText(/^Quantity/);
    await user.clear(coerced as HTMLElement);
    await user.tab();
    expect(coerced).not.toHaveAttribute('aria-invalid');
    await user.clear(strict as HTMLElement);
    await user.tab();
    await waitFor(() => expect(errorOf(strict as HTMLElement)).toBe('Enter a number.'));
    expect(strict).toHaveAttribute('aria-invalid', 'true');
    expect(coerced).not.toHaveAttribute('aria-invalid');
  });
});

describe('ValidationOptionalExample (the empty string)', () => {
  it('fails .optional() alone and passes the union and the toInput variants', async () => {
    const user = userEvent.setup();
    render(<ValidationOptionalExample />);
    const [optional, union, toInput] = screen.getAllByLabelText(/^Email/);
    for (const input of [optional, union, toInput]) {
      await user.click(input as HTMLElement);
      await user.tab();
    }
    await waitFor(() => expect(optional).toHaveAttribute('aria-invalid', 'true'));
    expect(union).not.toHaveAttribute('aria-invalid');
    expect(toInput).not.toHaveAttribute('aria-invalid');
    await user.type(union as HTMLElement, 'nope');
    await user.tab();
    await waitFor(() => expect(union).toHaveAttribute('aria-invalid', 'true'));
    expect(errorOf(union as HTMLElement)).toBe('Enter a valid address, or leave it empty.');
    expectNoConsoleNoise();
  });
});

describe('ValidationChoiceExample (a fixed list)', () => {
  it('both forms reject a value outside the list and accept one inside it', async () => {
    const user = userEvent.setup();
    render(<ValidationChoiceExample />);
    const inputs = screen.getAllByLabelText(/^Plan/);
    for (const input of inputs) {
      await user.click(input);
      await user.tab();
      await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
      expect(errorOf(input)).toBe('Choose basic or pro.');
      await user.clear(input);
      await user.type(input, 'pro');
      await user.tab();
      await waitFor(() => expect(input).not.toHaveAttribute('aria-invalid'));
    }
    expectNoConsoleNoise();
  });
});

describe('ValidationMessagesExample (first issue and message(issues))', () => {
  it('the default shows the first issue and the option joins every issue', async () => {
    const user = userEvent.setup();
    render(<ValidationMessagesExample />);
    const [first, all] = screen.getAllByLabelText(/^Password/);
    await user.click(first as HTMLElement);
    await user.tab();
    await user.click(all as HTMLElement);
    await user.tab();
    await waitFor(() => expect(errorOf(first as HTMLElement)).toBe('Use at least 8 characters.'));
    await waitFor(() =>
      expect(errorOf(all as HTMLElement)).toBe('Use at least 8 characters. Add a digit.'),
    );
  });
});

describe('ValidationNativeFirstExample (native validation comes first)', () => {
  it('an empty required field shows the browser message and does not call the schema', async () => {
    const user = userEvent.setup();
    render(<ValidationNativeFirstExample />);
    const input = screen.getByLabelText(/Display name/);
    await user.click(input);
    await user.tab();
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText(/The schema has been called/)).toHaveTextContent('called 0 times');
    await user.type(input, 'ab');
    await user.tab();
    expect(
      await screen.findByText('Use at least 3 characters.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/The schema has been called/)).not.toHaveTextContent('called 0 times');
  });
});

describe('ValidationAsyncExample (data-validating and discarded runs)', () => {
  it('sets data-validating while the check runs and shows the taken message once it settles', async () => {
    const user = userEvent.setup();
    const { container } = render(<ValidationAsyncExample />);
    const input = screen.getByLabelText(/^Username/);
    const root = container.querySelector('[data-validating], .panux-field, div[data-label-placement]') as HTMLElement;
    await user.type(input, 'ada');
    await waitFor(() => expect(root).toHaveAttribute('data-validating'));
    expect(readoutOf('data-validating')).toHaveTextContent('present');
    expect(
      await screen.findByText('That username is taken.', { selector: '[data-invalid]' }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(root).not.toHaveAttribute('data-validating');
    expectNoConsoleNoise();
  });

  it('every typed value still runs its check (the schema cannot be cancelled), and only the last result shows', async () => {
    const user = userEvent.setup();
    render(<ValidationAsyncExample />);
    const input = screen.getByLabelText(/^Username/);
    await user.type(input, 'adax');
    await waitFor(() => expect(readoutOf('Runs started')).toHaveTextContent('started 4,'));
    await waitFor(() => expect(readoutOf('Runs started')).toHaveTextContent('settled 4'), {
      timeout: 4000,
    });
    expect(errorOf(input)).toBeNull();
    expect(input).not.toHaveAttribute('aria-invalid');
  });
});

describe('ValidationComposeExample (order, first message wins)', () => {
  it('stops at the first message and records which validators ran', async () => {
    const user = userEvent.setup();
    render(<ValidationComposeExample />);
    const input = screen.getByLabelText(/^Username/);
    const readout = () => screen.getByText(/Validators called on the last run/);
    await user.type(input, 'ab');
    await user.tab();
    expect(
      await screen.findByText('Use at least 3 characters.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    expect(readout()).toHaveTextContent('format.');
    expect(readout()).not.toHaveTextContent('reserved');

    await user.clear(input);
    await user.type(input, 'Ada');
    await user.tab();
    expect(
      await screen.findByText('Use lowercase letters and digits only.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'admin');
    await user.tab();
    expect(
      await screen.findByText('That name is reserved.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    expect(readout()).toHaveTextContent('format, reserved.');

    await user.clear(input);
    await user.type(input, 'ada');
    await user.tab();
    expect(
      await screen.findByText('That username is taken.', { selector: '[data-invalid]' }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(readout()).toHaveTextContent('format, reserved, availability.');
    expectNoConsoleNoise();
  });
});

describe('ValidationReactHookFormExample (useForm and register)', () => {
  it('shows the React Hook Form message in Field.Error after a blur, with no console error', async () => {
    const user = userEvent.setup();
    render(<ValidationReactHookFormExample />);
    const email = screen.getByLabelText(/^Email/);
    await user.click(email);
    await user.tab();
    expect(
      await screen.findByText('Enter your email.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    await user.type(email, 'ada');
    await user.tab();
    expect(
      await screen.findByText('Enter an address like ada@example.com.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    await user.clear(email);
    await user.type(email, 'ada@example.com');
    await user.tab();
    await waitFor(() => expect(email).not.toHaveAttribute('aria-invalid'));
    expectNoConsoleNoise();
  });

  it('a submit with errors does not submit and focuses the first invalid field; a valid submit reads the values', async () => {
    const user = userEvent.setup();
    render(<ValidationReactHookFormExample />);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText('Enter your email.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Enter your name.', { selector: '[data-invalid]' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/^Email/)).toHaveFocus());
    expect(screen.getByText('Nothing submitted yet.')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Email/), 'ada@example.com');
    await user.type(screen.getByLabelText(/^Name/), 'Ada');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Submitted: Ada / ada@example.com')).toBeInTheDocument();
    expectNoConsoleNoise();
  });

  it('is wired to the real form: the form is the one the Field controls sit in', () => {
    const { container } = render(<ValidationReactHookFormExample />);
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    expect(within(form as HTMLElement).getAllByRole('textbox')).toHaveLength(2);
  });
});

describe('the Field page demos (schema and compose)', () => {
  it('FieldSchemaValidationExample shows the zod message after a blur and clears it for a valid value', async () => {
    const user = userEvent.setup();
    render(<FieldSchemaValidationExample />);
    const input = screen.getByLabelText(/^Postal code/);
    await user.click(input);
    await user.tab();
    await waitFor(() => expect(errorOf(input)).toBe('Enter five digits.'));
    await user.clear(input);
    await user.type(input, '12345');
    await user.tab();
    await waitFor(() => expect(input).not.toHaveAttribute('aria-invalid'));
    expectNoConsoleNoise();
  });

  it('FieldComposeValidatorsExample answers the schema first, then waits for the plain async validator', async () => {
    const user = userEvent.setup();
    const { container } = render(<FieldComposeValidatorsExample />);
    const input = screen.getByLabelText(/^Coupon code/);
    await user.click(input);
    await user.tab();
    await waitFor(() => expect(container.querySelector('[data-validating]')).not.toBeNull());
    await waitFor(() => expect(errorOf(input)).toBe('That code has expired.'));
    await user.clear(input);
    await user.type(input, 'spring');
    await user.tab();
    await waitFor(() => expect(errorOf(input)).toBe('Use six capital letters or digits.'));
    expect(container.querySelector('[data-validating]')).toBeNull();
    await user.clear(input);
    await user.type(input, 'SAVE20');
    await user.tab();
    await waitFor(() => expect(input).not.toHaveAttribute('aria-invalid'));
    expectNoConsoleNoise();
  });
});
