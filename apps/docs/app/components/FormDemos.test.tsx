import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as demos from './FormDemos';

// `Example` renders its Code tab through Shiki; mock it as the other demo tests do.
// The whole docs suite runs in parallel with other packages; 1 s is too tight for a findBy under load.
configure({ asyncUtilTimeout: 8000 });

vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

afterEach(() => {
  errorSpy.mockClear();
  warnSpy.mockClear();
  // The announcer is one global region appended to <body>; each test starts without it.
  document.querySelectorAll('[data-panux-announcer]').forEach((node) => node.remove());
});

function expectNoConsoleNoise() {
  expect(errorSpy).not.toHaveBeenCalled();
  expect(warnSpy).not.toHaveBeenCalled();
}

const forms = (): HTMLFormElement[] => Array.from(document.querySelectorAll('form'));
/** The buttons inside the demo's form(s), not the Example toolbar's. */
const submits = (root: HTMLElement) => within(root.querySelector('form')!).getAllByRole('button');
const polite = () => document.querySelector('[data-panux-announcer] [aria-live="polite"]')?.textContent ?? '';

describe('every Form demo', () => {
  const entries = Object.entries(demos).filter(([name]) => name.endsWith('Example')) as Array<
    [string, () => React.JSX.Element]
  >;

  it('exports the whole set the page uses', () => {
    expect(entries.map(([name]) => name).sort()).toEqual(
      [
        'FormActionArmExample',
        'FormAsChildExample',
        'FormAsyncActionExample',
        'FormClassNameStylingExample',
        'FormCompositionExample',
        'FormControlledExample',
        'FormControlledInvalidExample',
        'FormErrorsPropExample',
        'FormLifecycleExample',
        'FormReturnedErrorsExample',
        'FormSchemaExample',
        'FormStylingExample',
        'FormSubmitColorsExample',
        'FormSubmitDisabledExample',
        'FormSubmitRadiusExample',
        'FormSubmitSizesExample',
        'FormSubmitVariantsExample',
        'FormUsageExample',
        'FormValidationExample',
      ].sort(),
    );
  });

  it.each(entries)('renders %s with a real <form> and logs nothing', (_name, Demo) => {
    render(<Demo />);
    expect(forms().length).toBeGreaterThan(0);
    for (const form of forms()) expect(form).toHaveAttribute('data-state');
    expectNoConsoleNoise();
  });
});

describe('the Form.Submit axis galleries render every value at once', () => {
  it('renders three sizes, four variants, twenty variant and color pairs and five radii', () => {
    const sizes = render(<demos.FormSubmitSizesExample />);
    expect(submits(sizes.container)).toHaveLength(3);
    sizes.unmount();
    const variants = render(<demos.FormSubmitVariantsExample />);
    expect(submits(variants.container)).toHaveLength(4);
    variants.unmount();
    const colors = render(<demos.FormSubmitColorsExample />);
    expect(submits(colors.container)).toHaveLength(20);
    colors.unmount();
    const radius = render(<demos.FormSubmitRadiusExample />);
    expect(submits(radius.container)).toHaveLength(5);
    for (const button of submits(radius.container))
      expect(button).toHaveAttribute('type', 'submit');
  });

  it('renders an enabled and a disabled Form.Submit side by side in one form, and only the enabled one submits', async () => {
    const user = userEvent.setup();
    const { container } = render(<demos.FormSubmitDisabledExample />);
    expect(forms()).toHaveLength(1);
    const [enabled, disabled] = submits(container) as [HTMLElement, HTMLElement];
    expect(enabled).toBeEnabled();
    expect(disabled).toBeDisabled();
    expect(disabled).toHaveAttribute('type', 'submit');
    await user.click(disabled);
    expect(forms()[0]).toHaveAttribute('data-state', 'idle');
    await user.click(enabled);
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'pending'));
    expect(disabled).toBeDisabled();
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'success'));
    expect(await axe(container)).toHaveNoViolations();
  }, 15000);

  it('every Form.Submit takes the pending state of its form when one is pressed', async () => {
    const user = userEvent.setup();
    const { container } = render(<demos.FormSubmitSizesExample />);
    const buttons = submits(container);
    await user.click(buttons[0]!);
    await waitFor(() => {
      for (const button of buttons) expect(button).toHaveAttribute('data-state', 'pending');
    });
    await waitFor(() => {
      for (const button of buttons) expect(button).toHaveAttribute('data-state', 'success');
    });
  }, 15000);
});

describe('FormLifecycleExample', () => {
  it('holds one form in each of the four states and prints its real attributes', () => {
    render(<demos.FormLifecycleExample />);
    expect(forms().map((form) => form.getAttribute('data-state'))).toEqual([
      'idle',
      'pending',
      'success',
      'error',
    ]);
    const readouts = Array.from(document.querySelectorAll('[data-form-attributes]')).map(
      (node) => node.textContent ?? '',
    );
    expect(readouts[0]).toContain('data-state="idle"');
    expect(readouts[0]).toContain('aria-busy=absent');
    expect(readouts[1]).toContain('data-state="pending"');
    expect(readouts[1]).toContain('aria-busy="true"');
    expect(readouts[3]).toContain('data-state="error"');
    expectNoConsoleNoise();
  });
});

describe('FormUsageExample', () => {
  it('stops an invalid submit on the first invalid control, then walks pending and success', async () => {
    const user = userEvent.setup();
    render(<demos.FormUsageExample />);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveFocus());
    expect(forms()[0]).toHaveAttribute('data-invalid');
    expect(forms()[0]).toHaveAttribute('data-state', 'idle');
    await waitFor(() => expect(polite()).toBe('The form has errors'));
    await user.type(screen.getByLabelText(/^Name/), 'Ada');
    await user.type(screen.getByLabelText(/^Email/), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'pending'));
    expect(forms()[0]).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'success'));
    expect(forms()[0]).not.toHaveAttribute('aria-busy');
    await waitFor(() => expect(polite()).toBe('Account created'));
    expectNoConsoleNoise();
  }, 15000);
});

describe('FormAsyncActionExample', () => {
  it('a resolved action ends in success and a rejected one in error, without rethrowing', async () => {
    const user = userEvent.setup();
    render(<demos.FormAsyncActionExample />);
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'pending'));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'success'));
    await waitFor(() => expect(forms()[1]).toHaveAttribute('data-state', 'error'));
    expectNoConsoleNoise();
  }, 15000);
});

describe('FormControlledExample', () => {
  it('a controlled form displays the state it is given and a submit only reports', async () => {
    const user = userEvent.setup();
    render(<demos.FormControlledExample />);
    const [uncontrolled, controlled] = forms() as [HTMLFormElement, HTMLFormElement];
    await user.click(screen.getByRole('button', { name: 'success' }));
    expect(controlled).toHaveAttribute('data-state', 'success');
    expect(uncontrolled).toHaveAttribute('data-state', 'idle');
    await user.click(within(controlled).getByRole('button', { name: /^Send/ }));
    await waitFor(() =>
      expect(controlled.parentElement?.textContent).toContain('Last state reported: pending'),
    );
    expect(controlled).toHaveAttribute('data-state', 'success');
    expectNoConsoleNoise();
  }, 15000);
});

describe('FormAsChildExample', () => {
  it('the Root asChild form carries the state and the class, and Submit asChild stays a submit button with its name', () => {
    render(<demos.FormAsChildExample />);
    const [asChildForm] = forms() as [HTMLFormElement];
    expect(asChildForm).toHaveAttribute('data-state', 'idle');
    expect(asChildForm).toHaveAttribute('aria-label', 'Contact us');
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('type', 'submit');
    expect(save).toHaveAttribute('name', 'intent');
    expect(save).toHaveAttribute('value', 'save');
    expectNoConsoleNoise();
  });
});

describe('FormValidationExample', () => {
  it('blocks the submit, focuses the first invalid control and announces invalidLabel', async () => {
    const user = userEvent.setup();
    render(<demos.FormValidationExample />);
    await user.click(screen.getByRole('button', { name: 'Join' }));
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveFocus());
    expect(forms()[0]).toHaveAttribute('data-invalid');
    expect(screen.getByText('Include an @ in the address.')).toBeInTheDocument();
    expect(screen.getByText(/has run/).textContent).toContain('0');
    await waitFor(() => expect(polite()).toBe('The form has errors'));
    expect(document.querySelector('[data-focus-readout]')?.textContent).toContain('name');
    expectNoConsoleNoise();
  });
});

describe('FormReturnedErrorsExample', () => {
  it('shows the map onAction resolved on the Field, leaves the state idle and focuses the control', async () => {
    const user = userEvent.setup();
    render(<demos.FormReturnedErrorsExample />);
    await user.click(screen.getByRole('button', { name: 'Register' }));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'pending'));
    expect(await screen.findByText('That address is already registered.')).toBeInTheDocument();
    expect(forms()[0]).toHaveAttribute('data-state', 'idle');
    expect(screen.getByLabelText(/^Email/)).toHaveFocus();
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(polite()).toBe('The server rejected the form'));
    expectNoConsoleNoise();
  }, 15000);
});

describe('FormErrorsPropExample', () => {
  it('applies the errors prop after the action settles and moves focus to the first invalid control', async () => {
    const user = userEvent.setup();
    render(<demos.FormErrorsPropExample />);
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(await screen.findByText('That username is taken.')).toBeInTheDocument();
    expect(screen.getByText('The invite code has 4 characters.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/^Username/)).toHaveFocus());
    await user.type(screen.getByLabelText(/^Username/), 'x');
    await waitFor(() => expect(screen.queryByText('That username is taken.')).toBeNull());
    expect(screen.getByText('The invite code has 4 characters.')).toBeInTheDocument();
    expectNoConsoleNoise();
  }, 15000);
});

describe('FormSchemaExample', () => {
  it('shows each zod message on its field, including the path-mapped refine, then accepts valid data', async () => {
    const user = userEvent.setup();
    render(<demos.FormSchemaExample />);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter an address like ada@example.com.')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/^Email/)).toHaveFocus());
    const email = screen.getByLabelText(/^Email/);
    const password = screen.getByLabelText(/^Password/);
    const confirm = screen.getByLabelText(/^Confirm password/);
    await user.clear(email);
    await user.type(email, 'ada@example.com');
    await user.clear(password);
    await user.type(password, 'correct horse');
    await user.clear(confirm);
    await user.type(confirm, 'correct hors');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('The passwords differ.')).toBeInTheDocument();
    await waitFor(() => expect(confirm).toHaveFocus());
    await user.type(confirm, 'e');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText(/Accounts created/).textContent).toContain('1'));
    expectNoConsoleNoise();
  }, 20000);
});

describe('FormControlledInvalidExample (the documented limitation)', () => {
  it('a Field with invalid and nothing that clears it blocks every submit; one that follows onInvalidChange does not', async () => {
    const user = userEvent.setup();
    render(<demos.FormControlledInvalidExample />);
    const [stuck, followed] = forms() as [HTMLFormElement, HTMLFormElement];
    await user.click(within(stuck).getByRole('button', { name: 'Send' }));
    await user.click(within(stuck).getByRole('button', { name: 'Send' }));
    await user.click(within(followed).getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(followed.textContent).toContain('has run 1 times'));
    expect(stuck.textContent).toContain('has run 0 times');
    expect(stuck).toHaveAttribute('data-invalid');
    expectNoConsoleNoise();
  }, 15000);
});

describe('FormActionArmExample', () => {
  it('shows pending from the form status, then the state the action result gives', async () => {
    const user = userEvent.setup();
    render(<demos.FormActionArmExample />);
    await user.click(screen.getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'pending'));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'error'));
    await waitFor(() => expect(polite()).toBe('Not subscribed: use an example.com address'));
    const email = screen.getByLabelText(/^Email/);
    await user.clear(email);
    await user.type(email, 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(forms()[0]).toHaveAttribute('data-state', 'success'));
    expectNoConsoleNoise();
  }, 20000);
});

describe('FormCompositionExample', () => {
  it('stops on the empty required name inside the Fieldset and resets', async () => {
    const user = userEvent.setup();
    render(<demos.FormCompositionExample />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveFocus());
    expect(screen.getByRole('group', { name: 'Profile' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Bio/), 'Wrote a program.');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText(/^Bio/)).toHaveValue('');
    expectNoConsoleNoise();
  });

  it('has no live region of its own: the saved readout is aria-hidden, so the Form announces the outcome once', async () => {
    const user = userEvent.setup();
    const { container } = render(<demos.FormCompositionExample />);
    expect(container.querySelector('[aria-live]')).toBeNull();
    await user.type(screen.getByLabelText(/^Name/), 'Ada');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const readout = await screen.findByText(/^Saved: Ada/, undefined, { timeout: 3000 });
    expect(readout).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[aria-live]')).toBeNull();
    await waitFor(() => expect(polite()).toBe('Profile saved'));
  });
});

describe('FormStylingExample', () => {
  it('the card follows data-invalid, which is on the real form', async () => {
    const user = userEvent.setup();
    render(<demos.FormStylingExample />);
    const [card] = forms() as [HTMLFormElement];
    await user.click(within(card).getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(card).toHaveAttribute('data-invalid'));
    expect(card.className).toContain('stateCard');
    expectNoConsoleNoise();
  });
});

describe('Form demos in a state: zero axe violations', () => {
  it('a blocked submit, a returned message and the controlled states', async () => {
    const user = userEvent.setup();
    const blocked = render(<demos.FormSchemaExample />);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText('Use at least 8 characters.');
    expect(await axe(blocked.container)).toHaveNoViolations();
    blocked.unmount();
    const lifecycle = render(<demos.FormLifecycleExample />);
    expect(await axe(lifecycle.container)).toHaveNoViolations();
  });
});
