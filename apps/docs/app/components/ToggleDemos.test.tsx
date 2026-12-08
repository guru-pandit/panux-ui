import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as checkboxDemos from './CheckboxDemos';
import * as radioDemos from './RadioDemos';
import * as switchDemos from './SwitchDemos';

// `Example` renders its Code tab through Shiki; mock it as the other demo tests do.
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

type Demo = () => React.JSX.Element;
const exampleEntries = (module: Record<string, unknown>) =>
  Object.entries(module).filter(([name]) => name.endsWith('Example')) as Array<[string, Demo]>;

describe('every toggle demo', () => {
  const all = [
    ...exampleEntries(checkboxDemos),
    ...exampleEntries(radioDemos),
    ...exampleEntries(switchDemos),
  ];

  it('exports the set the three pages use', () => {
    expect(all.map(([name]) => name).sort()).toEqual(
      [
        'CheckboxAsChildExample',
        'CheckboxClassNameStylingExample',
        'CheckboxColorsExample',
        'CheckboxCompositionExample',
        'CheckboxControlledUncontrolledExample',
        'CheckboxDensityExample',
        'CheckboxFormResetExample',
        'CheckboxGroupControlledExample',
        'CheckboxGroupOrientationExample',
        'CheckboxIndeterminateExample',
        'CheckboxInsideFieldExample',
        'CheckboxRadiusExample',
        'CheckboxRightToLeftExample',
        'CheckboxSizesExample',
        'CheckboxStatesExample',
        'CheckboxStylingExample',
        'CheckboxUsageExample',
        'CheckboxVariantsExample',
        'RadioAsChildExample',
        'RadioClassNameStylingExample',
        'RadioColorsExample',
        'RadioCompositionExample',
        'RadioControlledUncontrolledExample',
        'RadioDensityExample',
        'RadioFormResetExample',
        'RadioInsideFieldExample',
        'RadioOrientationExample',
        'RadioRightToLeftExample',
        'RadioSizesExample',
        'RadioStatesExample',
        'RadioStylingExample',
        'RadioUsageExample',
        'RadioVariantsExample',
        'SwitchAsChildExample',
        'SwitchAsyncActionExample',
        'SwitchClassNameStylingExample',
        'SwitchColorsExample',
        'SwitchCompositionExample',
        'SwitchControlledUncontrolledExample',
        'SwitchDensityExample',
        'SwitchFormResetExample',
        'SwitchInsideFieldExample',
        'SwitchLifecycleExample',
        'SwitchRadiusExample',
        'SwitchResetAfterExample',
        'SwitchRightToLeftExample',
        'SwitchSizesExample',
        'SwitchStatesExample',
        'SwitchStylingExample',
        'SwitchUsageExample',
      ].sort(),
    );
  });

  it.each(all)('renders %s with every toggle named and no console noise', (_name, Demo) => {
    const { container } = render(<Demo />);
    const inputs = container.querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"], input[type="radio"]',
    );
    expect(inputs.length).toBeGreaterThan(0);
    for (const input of inputs) {
      // A toggle with neither a label nor an aria-label would be unnamed: the demos name every one.
      expect(
        input.labels?.length ||
          input.getAttribute('aria-label') ||
          input.getAttribute('aria-labelledby'),
        'every toggle input is named',
      ).toBeTruthy();
    }
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('Checkbox demos', () => {
  it('the indeterminate parent follows its children and sets them all on a click', () => {
    render(<checkboxDemos.CheckboxIndeterminateExample />);
    const parent = screen.getByRole('checkbox', { name: 'All notifications' }) as HTMLInputElement;
    expect(parent.indeterminate).toBe(true);
    expect(parent).toHaveAttribute('data-indeterminate');
    fireEvent.click(parent);
    for (const name of ['email', 'sms', 'push']) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked();
    }
    expect(parent.indeterminate).toBe(false);
    expect(parent).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'sms' }));
    expect(parent.indeterminate).toBe(true);
    fireEvent.click(parent);
    // A click on an indeterminate parent checks it, as the page says.
    expect(parent).toBeChecked();
  });

  it('the controlled group is driven from outside and prints its array', () => {
    render(<checkboxDemos.CheckboxGroupControlledExample />);
    const group = screen.getByRole('group', { name: 'Controlled toppings' });
    expect(within(group).getByRole('checkbox', { name: 'olives' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    for (const name of ['cheese', 'olives', 'peppers']) {
      expect(within(group).getByRole('checkbox', { name })).toBeChecked();
    }
    expect(screen.getByText('["cheese","olives","peppers"]')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('[]')).toBeInTheDocument();
  });

  it('the composition form is blocked until the required terms box is checked, then submits the checked interests under one name', () => {
    render(<checkboxDemos.CheckboxCompositionExample />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'forms' }));
    // The Field is required, so the native constraint blocks the submit and nothing is read.
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(screen.getByText('(not submitted)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I accept the terms' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(screen.getByText(/"terms":"accepted"/)).toBeInTheDocument();
    expect(screen.getByText(/"interests":\["tokens","forms"\]/)).toBeInTheDocument();
  });

  it('pins an explicit dir on each right-to-left pane so the preview toggle cannot flip them', () => {
    const { container } = render(<checkboxDemos.CheckboxRightToLeftExample />);
    expect(
      Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir')),
    ).toEqual(expect.arrayContaining(['ltr', 'rtl']));
  });
});

describe('Radio demos', () => {
  it('the controlled group follows an outside change and prints its value', () => {
    render(<radioDemos.RadioControlledUncontrolledExample />);
    const group = screen.getByRole('radiogroup', { name: 'Controlled plan' });
    expect(within(group).getByRole('radio', { name: 'team' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Select free from outside' }));
    expect(within(group).getByRole('radio', { name: 'free' })).toBeChecked();
    expect(screen.getByText('"free"')).toBeInTheDocument();
  });

  it('the composition form submits the selected value of each group under its name', () => {
    render(<radioDemos.RadioCompositionExample />);
    fireEvent.click(screen.getByRole('radio', { name: 'enterprise' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/"plan":"enterprise"/)).toBeInTheDocument();
    expect(screen.getByText(/"billing":"monthly"/)).toBeInTheDocument();
  });

  it('the read-only group keeps its selection', () => {
    render(<radioDemos.RadioStatesExample />);
    const group = screen.getByRole('radiogroup', { name: 'Read-only' });
    expect(group).toHaveAttribute('aria-readonly', 'true');
    fireEvent.click(within(group).getByRole('radio', { name: 'Option b' }));
    expect(within(group).getByRole('radio', { name: 'Option a' })).toBeChecked();
  });
});

describe('Switch demos', () => {
  it('the lifecycle demo sets every state on every part and prints it from the DOM', () => {
    const { container } = render(<switchDemos.SwitchLifecycleExample />);
    for (const state of ['idle', 'pending', 'success', 'error']) {
      const roots = container.querySelectorAll(`span[data-state="${state}"]`);
      expect(roots.length, `${state}: two roots`).toBeGreaterThanOrEqual(2);
      expect(
        container.querySelector(`input[data-state="${state}"]`),
        `${state}: the input carries it`,
      ).not.toBeNull();
    }
    expect(screen.getAllByText(/data-state="pending"/).length).toBe(2);
  });

  describe('the async action demo', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const polite = () =>
      document.querySelector('[data-panux-announcer] [aria-live="polite"]')?.textContent ?? '';

    it('flips at once, goes pending, then success, and announces the labels', async () => {
      render(<switchDemos.SwitchAsyncActionExample />);
      const input = screen.getByRole('switch', { name: 'Saves in 1.2 s' });
      expect(input).not.toBeChecked();
      await act(async () => void fireEvent.click(input));
      expect(input).toBeChecked();
      expect(input).toHaveAttribute('data-state', 'pending');
      expect(input).toHaveAttribute('aria-busy', 'true');
      await act(async () => void vi.advanceTimersByTime(100));
      expect(polite()).toBe('Saving alerts');
      await act(async () => void vi.advanceTimersByTime(1200));
      expect(input).toHaveAttribute('data-state', 'success');
      await act(async () => void vi.advanceTimersByTime(100));
      expect(polite()).toBe('Alerts saved');
      await act(async () => void vi.advanceTimersByTime(2000));
      expect(input).toHaveAttribute('data-state', 'idle');
      expect(input).toBeChecked();
    });

    it('moves a rejected switch back to its previous value and shows error', async () => {
      render(<switchDemos.SwitchAsyncActionExample />);
      const input = screen.getByRole('switch', { name: 'Fails after 1.2 s' });
      expect(input).toBeChecked();
      await act(async () => void fireEvent.click(input));
      expect(input).not.toBeChecked();
      await act(async () => void vi.advanceTimersByTime(1200));
      expect(input).toHaveAttribute('data-state', 'error');
      expect(input).toBeChecked();
      await act(async () => void vi.advanceTimersByTime(100));
      expect(polite()).toBe('Digest not saved, change undone');
    });
  });

  it('the composition form submits a switch as its value only while it is on', () => {
    render(<switchDemos.SwitchCompositionExample />);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText(/"alerts":"enabled"/)).toBeInTheDocument();
    expect(screen.getByText(/"digest":null/)).toBeInTheDocument();
  });
});
