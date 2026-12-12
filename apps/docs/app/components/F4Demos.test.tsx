import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as segmentedDemos from './SegmentedControlDemos';
import * as selectDemos from './SelectDemos';

// `Example` renders its Code tab through Shiki; mock it as the other demo tests do.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

afterEach(() => {
  errorSpy.mockClear();
  warnSpy.mockClear();
});

type Demo = () => React.JSX.Element;
const exampleEntries = (module: Record<string, unknown>) =>
  Object.entries(module).filter(([name]) => name.endsWith('Example')) as Array<[string, Demo]>;

describe('every F4 demo', () => {
  const all = [...exampleEntries(segmentedDemos), ...exampleEntries(selectDemos)];

  it('exports the named examples of both pages', () => {
    expect(exampleEntries(segmentedDemos).map(([name]) => name).sort()).toEqual(
      [
        'SegmentedControlAsChildExample',
        'SegmentedControlClassNameStylingExample',
        'SegmentedControlColorsExample',
        'SegmentedControlCompositionExample',
        'SegmentedControlControlledUncontrolledExample',
        'SegmentedControlDensityExample',
        'SegmentedControlDisabledExample',
        'SegmentedControlFormResetExample',
        'SegmentedControlFullWidthExample',
        'SegmentedControlInsideFieldExample',
        'SegmentedControlInvalidRequiredExample',
        'SegmentedControlNothingSelectedExample',
        'SegmentedControlOrientationExample',
        'SegmentedControlRadiusExample',
        'SegmentedControlReadOnlyExample',
        'SegmentedControlRightToLeftExample',
        'SegmentedControlSizesExample',
        'SegmentedControlStylingExample',
        'SegmentedControlUsageExample',
        'SegmentedControlVariantsExample',
        'SegmentedControlWithIconExample',
      ].sort(),
    );
    expect(exampleEntries(selectDemos).map(([name]) => name).sort()).toEqual(
      [
        'SelectAsChildExample',
        'SelectClassNameStylingExample',
        'SelectColorsExample',
        'SelectCompositionExample',
        'SelectContentWidthExample',
        'SelectControlledUncontrolledExample',
        'SelectCustomItemsExample',
        'SelectDensityExample',
        'SelectDisabledExample',
        'SelectFormExample',
        'SelectGroupsExample',
        'SelectInsideFieldExample',
        'SelectInvalidRequiredExample',
        'SelectLoadedLaterExample',
        'SelectLongListExample',
        'SelectPlacementExample',
        'SelectPlaceholderExample',
        'SelectRadiusExample',
        'SelectReadOnlyExample',
        'SelectRightToLeftExample',
        'SelectSizesExample',
        'SelectStylingExample',
        'SelectUsageExample',
        'SelectVariantsExample',
      ].sort(),
    );
  });

  it.each(all)('renders %s with every control named and no console noise', (_name, Demo) => {
    const { container } = render(<Demo />);
    const controls = container.querySelectorAll<HTMLElement>('input[type="radio"], button[role="combobox"]');
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) {
      const named =
        (control as HTMLInputElement).labels?.length ||
        control.getAttribute('aria-label') ||
        control.getAttribute('aria-labelledby') ||
        control.closest('label')?.textContent ||
        control.parentElement?.textContent;
      expect(named, `${_name}: every control is named`).toBeTruthy();
    }
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('Segmented Control demos', () => {
  it('every axis demo renders every value of its axis', () => {
    const count = (node: React.JSX.Element) => {
      const view = render(node);
      const total = view.container.querySelectorAll('[role="radiogroup"]').length;
      view.unmount();
      return total;
    };
    expect(count(<segmentedDemos.SegmentedControlSizesExample />)).toBe(3);
    expect(count(<segmentedDemos.SegmentedControlVariantsExample />)).toBe(2);
    expect(count(<segmentedDemos.SegmentedControlRadiusExample />)).toBe(5);
    expect(count(<segmentedDemos.SegmentedControlColorsExample />)).toBe(10);
    expect(count(<segmentedDemos.SegmentedControlOrientationExample />)).toBe(2);
  });

  it('the controlled group follows an outside change and prints its value', () => {
    render(<segmentedDemos.SegmentedControlControlledUncontrolledExample />);
    const group = screen.getByRole('radiogroup', { name: 'Period, controlled' });
    expect(group.querySelector<HTMLInputElement>('input:checked')?.value).toBe('week');
    fireEvent.click(screen.getByRole('button', { name: 'Select Month from outside' }));
    expect(group.querySelector<HTMLInputElement>('input:checked')?.value).toBe('month');
    expect(screen.getByText('"month"')).toBeInTheDocument();
  });

  it('the nothing-selected group has no checked segment', () => {
    render(<segmentedDemos.SegmentedControlNothingSelectedExample />);
    const group = screen.getByRole('radiogroup', { name: 'T-shirt size, none chosen' });
    expect(group.querySelector('input:checked')).toBeNull();
    expect(group.querySelector('[data-checked]')).toBeNull();
  });

  it('the read-only group keeps its value under a click', async () => {
    const user = userEvent.setup();
    render(<segmentedDemos.SegmentedControlReadOnlyExample />);
    await user.click(screen.getByText('List'));
    const group = screen.getByRole('radiogroup', { name: 'View, read-only' });
    expect(group.querySelector<HTMLInputElement>('input:checked')?.value).toBe('grid');
    expect(group).toHaveAttribute('aria-readonly', 'true');
  });

  it('the form reset returns the groups to their defaults', async () => {
    const user = userEvent.setup();
    render(<segmentedDemos.SegmentedControlFormResetExample />);
    await user.click(screen.getByText('List'));
    await user.click(screen.getByText('km'));
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    const view = screen.getByRole('radiogroup', { name: 'View' });
    expect(view.querySelector<HTMLInputElement>('input:checked')?.value).toBe('grid');
    expect(screen.getByRole('radiogroup', { name: 'Unit' }).querySelector('input:checked')).toBeNull();
  });

  it('pins an explicit dir on each right-to-left pane so the preview toggle cannot flip them', () => {
    const { container } = render(<segmentedDemos.SegmentedControlRightToLeftExample />);
    expect(Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir'))).toEqual(
      expect.arrayContaining(['ltr', 'rtl']),
    );
  });
});

describe('Select demos', () => {
  it('every axis demo renders every value of its axis', () => {
    const count = (node: React.JSX.Element) => {
      const view = render(node);
      const total = view.container.querySelectorAll('button[role="combobox"]').length;
      view.unmount();
      return total;
    };
    expect(count(<selectDemos.SelectSizesExample />)).toBe(3);
    expect(count(<selectDemos.SelectVariantsExample />)).toBe(2);
    expect(count(<selectDemos.SelectRadiusExample />)).toBe(5);
    expect(count(<selectDemos.SelectColorsExample />)).toBe(10);
    expect(count(<selectDemos.SelectContentWidthExample />)).toBe(2);
    expect(count(<selectDemos.SelectPlacementExample />)).toBe(6);
  });

  it('the controlled select follows an outside change and prints its value', () => {
    render(<selectDemos.SelectControlledUncontrolledExample />);
    const trigger = screen.getByRole('combobox', { name: 'Controlled (value and open)' });
    expect(trigger).toHaveTextContent('Banana');
    fireEvent.click(screen.getByRole('button', { name: 'Select Date from outside' }));
    expect(trigger).toHaveTextContent('Date');
    expect(screen.getByText('"date"')).toBeInTheDocument();
  });

  it('opens with the keyboard, chooses an item and closes, in the usage demo', async () => {
    const user = userEvent.setup();
    render(<selectDemos.SelectUsageExample />);
    const trigger = screen.getByRole('combobox', { name: 'Fruit' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('Banana');
  });

  it('the read-only select stays closed under a click and the keys and still submits its value', async () => {
    const user = userEvent.setup();
    render(<selectDemos.SelectReadOnlyExample />);
    const trigger = screen.getByRole('combobox', { name: 'Read-only (try to open it)' });
    await user.click(trigger);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-readonly', 'true');
    expect(screen.getByText(/fruit="banana"/)).toBeInTheDocument();
  });

  it('the form submits nothing for a required empty select and the reset returns the defaults', async () => {
    const user = userEvent.setup();
    render(<selectDemos.SelectFormExample />);
    const city = document.querySelector<HTMLSelectElement>('select[name="city"]');
    expect(city?.validity.valueMissing).toBe(true);
    const fruit = screen.getByRole('combobox', { name: 'Fruit (default: Banana)' });
    fruit.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(fruit).toHaveTextContent('Cherry');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(fruit).toHaveTextContent('Banana');
  });

  it('loads more items into an open list', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<selectDemos.SelectLoadedLaterExample />);
      expect(document.querySelectorAll('[role="option"]')).toHaveLength(2);
      fireEvent.click(screen.getByRole('button', { name: 'Load more cities' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(900);
      });
      expect(document.querySelectorAll('[role="option"]')).toHaveLength(6);
    } finally {
      vi.useRealTimers();
    }
  });

  it('pins an explicit dir on each right-to-left pane so the preview toggle cannot flip them', () => {
    const { container } = render(<selectDemos.SelectRightToLeftExample />);
    expect(Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir'))).toEqual(
      expect.arrayContaining(['ltr', 'rtl']),
    );
  });
});
