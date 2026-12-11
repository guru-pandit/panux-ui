import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as nativeSelectDemos from './NativeSelectDemos';
import * as numberInputDemos from './NumberInputDemos';
import * as sliderDemos from './SliderDemos';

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

describe('every F3 control demo', () => {
  const all = [
    ...exampleEntries(nativeSelectDemos),
    ...exampleEntries(numberInputDemos),
    ...exampleEntries(sliderDemos),
  ];

  it('exports the set the three pages use', () => {
    expect(all.map(([name]) => name).sort()).toEqual(
      [
        'NativeSelectAsChildExample',
        'NativeSelectClassNameStylingExample',
        'NativeSelectColorsExample',
        'NativeSelectCompositionExample',
        'NativeSelectControlledUncontrolledExample',
        'NativeSelectDensityExample',
        'NativeSelectDisabledExample',
        'NativeSelectFormResetExample',
        'NativeSelectInsideFieldExample',
        'NativeSelectInvalidRequiredExample',
        'NativeSelectOptionGroupsExample',
        'NativeSelectPlaceholderExample',
        'NativeSelectRadiusExample',
        'NativeSelectReadOnlyExample',
        'NativeSelectRightToLeftExample',
        'NativeSelectSizesExample',
        'NativeSelectStylingExample',
        'NativeSelectUsageExample',
        'NativeSelectVariantsExample',
        'NumberInputAsChildExample',
        'NumberInputClassNameStylingExample',
        'NumberInputColorsExample',
        'NumberInputCompositionExample',
        'NumberInputControlledUncontrolledExample',
        'NumberInputDensityExample',
        'NumberInputDisabledReadOnlyExample',
        'NumberInputFormResetExample',
        'NumberInputFormattingExample',
        'NumberInputInsideFieldExample',
        'NumberInputInvalidRequiredExample',
        'NumberInputLargeStepExample',
        'NumberInputLocalesExample',
        'NumberInputMinMaxStepExample',
        'NumberInputRadiusExample',
        'NumberInputRightToLeftExample',
        'NumberInputSizesExample',
        'NumberInputStylingExample',
        'NumberInputUsageExample',
        'NumberInputVariantsExample',
        'SliderAsChildExample',
        'SliderClassNameStylingExample',
        'SliderColorsExample',
        'SliderCommitExample',
        'SliderCompositionExample',
        'SliderControlledUncontrolledExample',
        'SliderDensityExample',
        'SliderDisabledReadOnlyExample',
        'SliderFormResetExample',
        'SliderInsideFieldExample',
        'SliderInvalidRequiredExample',
        'SliderOrientationExample',
        'SliderRadiusExample',
        'SliderRangeExample',
        'SliderRightToLeftExample',
        'SliderSizesExample',
        'SliderStepExample',
        'SliderStylingExample',
        'SliderUsageExample',
        'SliderValueTextExample',
      ].sort(),
    );
  });

  it.each(all)('renders %s with every control named and no console noise', (_name, Demo) => {
    const { container } = render(<Demo />);
    const controls = container.querySelectorAll<HTMLElement>(
      'select, input[role="spinbutton"], input[type="range"]',
    );
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) {
      // A control with neither a label nor an aria-label would be unnamed: the demos name every one.
      const named =
        (control as HTMLInputElement).labels?.length ||
        control.getAttribute('aria-label') ||
        control.getAttribute('aria-labelledby');
      expect(named, 'every control is named').toBeTruthy();
      // One name only: a visible label plus an aria-label would name it twice.
      const sources = [
        (control as HTMLInputElement).labels?.length ? 'label' : '',
        control.getAttribute('aria-label') ? 'aria-label' : '',
      ].filter(Boolean);
      expect(sources.length, `${_name}: one naming source`).toBeLessThanOrEqual(1);
    }
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('Native Select demos', () => {
  it('the read-only select keeps its value under a click and the change keys and still submits it', () => {
    render(<nativeSelectDemos.NativeSelectReadOnlyExample />);
    const select = screen.getByLabelText('Read-only (try to change it)') as HTMLSelectElement;
    expect(select).toHaveAttribute('aria-readonly', 'true');
    expect(select).not.toHaveAttribute('required');
    fireEvent.keyDown(select, { key: 'ArrowDown' });
    fireEvent.change(select, { target: { value: 'in' } });
    expect(select.value).toBe('fr');
    expect(screen.getByText(/country="fr"/)).toBeInTheDocument();
  });

  it('the controlled select follows an outside change and prints its value', () => {
    render(<nativeSelectDemos.NativeSelectControlledUncontrolledExample />);
    const select = screen.getByLabelText('Controlled (value)') as HTMLSelectElement;
    expect(select.value).toBe('fr');
    fireEvent.click(screen.getByRole('button', { name: 'Select India from outside' }));
    expect(select.value).toBe('in');
    expect(screen.getByText('"in"')).toBeInTheDocument();
  });

  it('the placeholder selects start on the empty option and the required one is valueMissing', () => {
    render(<nativeSelectDemos.NativeSelectPlaceholderExample />);
    const required = screen.getByLabelText('placeholder and required') as HTMLSelectElement;
    expect(required.value).toBe('');
    expect(required.validity.valueMissing).toBe(true);
    expect((screen.getByLabelText('placeholder and defaultValue') as HTMLSelectElement).value).toBe('fr');
  });

  it('the form reset returns the placeholder select to its placeholder', () => {
    render(<nativeSelectDemos.NativeSelectFormResetExample />);
    const city = screen.getByLabelText('City (default: the placeholder)') as HTMLSelectElement;
    fireEvent.change(city, { target: { value: 'par' } });
    expect(city.value).toBe('par');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(city.value).toBe('');
  });

  it('the composition form is blocked until a country is chosen, then submits both values', () => {
    render(<nativeSelectDemos.NativeSelectCompositionExample />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('(not submitted)')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Country' }), { target: { value: 'in' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/"country":"in"/)).toBeInTheDocument();
    expect(screen.getByText(/"plan":"team"/)).toBeInTheDocument();
  });

  it('pins an explicit dir on each right-to-left pane so the preview toggle cannot flip them', () => {
    const { container } = render(<nativeSelectDemos.NativeSelectRightToLeftExample />);
    expect(
      Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir')),
    ).toEqual(expect.arrayContaining(['ltr', 'rtl']));
  });

  it('every axis demo renders every value of its axis', () => {
    const sizes = render(<nativeSelectDemos.NativeSelectSizesExample />);
    expect(sizes.container.querySelectorAll('select')).toHaveLength(3);
    sizes.unmount();
    const variants = render(<nativeSelectDemos.NativeSelectVariantsExample />);
    expect(variants.container.querySelectorAll('select')).toHaveLength(2);
    variants.unmount();
    const radius = render(<nativeSelectDemos.NativeSelectRadiusExample />);
    expect(radius.container.querySelectorAll('select')).toHaveLength(5);
    radius.unmount();
    const colors = render(<nativeSelectDemos.NativeSelectColorsExample />);
    expect(colors.container.querySelectorAll('select')).toHaveLength(10);
  });
});

describe('Number Input demos', () => {
  const field = (name: string) => screen.getByRole('spinbutton', { name }) as HTMLInputElement;

  it('the percent field reads a bare number as a percent and submits the canonical number', async () => {
    const user = userEvent.setup();
    render(<numberInputDemos.NumberInputFormattingExample />);
    const percent = field('Percent (type 50 or 50%)');
    expect(percent.value).toBe('25%');
    await user.clear(percent);
    await user.type(percent, '50');
    await user.tab();
    expect(percent.value).toBe('50%');
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 5))));
    expect(screen.getByText(/percent="0.5"/)).toBeInTheDocument();
    expect(screen.getByText(/currency="19.99"/)).toBeInTheDocument();
    expect(field('Currency').value).toBe('$19.99');
  });

  it('the five locale rows write the same value with their own separators, and pin their own dir', () => {
    const { container } = render(<numberInputDemos.NumberInputLocalesExample />);
    expect(field('en-US').value).toBe('1,234,567.89');
    expect(field('de-DE').value).toBe('1.234.567,89');
    expect(field('fr-FR').value.replace(/\s/g, ' ')).toBe('1 234 567,89');
    expect(field('hi-IN').value).toBe('12,34,567.89');
    // Arabic-Indic digits, never the Latin ones.
    expect(field('ar-EG').value).not.toMatch(/[0-9]/);
    const dirs = Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir'));
    expect(dirs.filter((dir) => dir === 'rtl')).toHaveLength(1);
    // The Example chrome adds its own two ltr nodes (toolbar and code pane), so count at least the four rows.
    expect(dirs.filter((dir) => dir === 'ltr').length).toBeGreaterThanOrEqual(4);
  });

  it('the min, max and step demo clamps a typed value and disables the stepper at the bound', async () => {
    const user = userEvent.setup();
    render(<numberInputDemos.NumberInputMinMaxStepExample />);
    const first = field('min=0 max=10, at the maximum');
    expect(first.value).toBe('10');
    const root = first.closest('div');
    expect(root?.querySelector('[data-disabled]')).not.toBeNull();
    await user.clear(first);
    await user.type(first, '99');
    await user.tab();
    expect(first.value).toBe('10');
  });

  it('the large step demo moves by the large step on PageUp', async () => {
    const user = userEvent.setup();
    render(<numberInputDemos.NumberInputLargeStepExample />);
    const two = field('step=0.5 largeStep=2');
    await user.click(two);
    await user.keyboard('{PageUp}');
    expect(two.value).toBe('7');
    await user.keyboard('{ArrowUp}');
    expect(two.value).toBe('7.5');
  });

  it('the controlled input follows the outside buttons and prints its value', () => {
    render(<numberInputDemos.NumberInputControlledUncontrolledExample />);
    fireEvent.click(screen.getByRole('button', { name: 'Set 15' }));
    expect(field('Controlled (value)').value).toBe('15');
    expect(screen.getByText('15')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(field('Controlled (value)').value).toBe('');
    expect(screen.getByText('null')).toBeInTheDocument();
  });

  it('the composition form is blocked while the required quantity is empty, then submits the canonical numbers', async () => {
    const user = userEvent.setup();
    render(<numberInputDemos.NumberInputCompositionExample />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(screen.getByText('(not submitted)')).toBeInTheDocument();
    await user.type(field('Quantity'), '3');
    await user.tab();
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(screen.getByText(/"quantity":"3"/)).toBeInTheDocument();
    expect(screen.getByText(/"discount":"0.1"/)).toBeInTheDocument();
  });

  it('the form reset returns each field to its default', async () => {
    const user = userEvent.setup();
    render(<numberInputDemos.NumberInputFormResetExample />);
    await user.click(field('Quantity (default: 3)'));
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(field('Quantity (default: 3)').value).toBe('5');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(field('Quantity (default: 3)').value).toBe('3');
  });

  it('the as child demo renders a section root with the steppers as named buttons', () => {
    const { container } = render(<numberInputDemos.NumberInputAsChildExample />);
    expect(container.querySelector('section')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Add one' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove one' })).toBeInTheDocument();
  });

  it('every axis demo renders every value of its axis', () => {
    const sizes = render(<numberInputDemos.NumberInputSizesExample />);
    expect(sizes.container.querySelectorAll('[role="spinbutton"]')).toHaveLength(3);
    sizes.unmount();
    const variants = render(<numberInputDemos.NumberInputVariantsExample />);
    expect(variants.container.querySelectorAll('[role="spinbutton"]')).toHaveLength(2);
    variants.unmount();
    const radius = render(<numberInputDemos.NumberInputRadiusExample />);
    expect(radius.container.querySelectorAll('[role="spinbutton"]')).toHaveLength(5);
    radius.unmount();
    const colors = render(<numberInputDemos.NumberInputColorsExample />);
    expect(colors.container.querySelectorAll('[role="spinbutton"]')).toHaveLength(10);
  });

  it('pins an explicit dir on each right-to-left pane', () => {
    const { container } = render(<numberInputDemos.NumberInputRightToLeftExample />);
    expect(
      Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir')),
    ).toEqual(expect.arrayContaining(['ltr', 'rtl']));
  });
});

describe('Slider demos', () => {
  it('the range demo is a named group of two named sliders that never cross', async () => {
    const user = userEvent.setup();
    render(<sliderDemos.SliderRangeExample />);
    const group = screen.getByRole('group', { name: 'Price range' });
    const min = within(group).getByRole('slider', { name: 'Minimum price' }) as HTMLInputElement;
    const max = within(group).getByRole('slider', { name: 'Maximum price' }) as HTMLInputElement;
    expect([min.value, max.value]).toEqual(['20', '70']);
    min.focus();
    await user.keyboard('{End}');
    expect(min.value).toBe('70');
    expect(max.value).toBe('70');
    expect(screen.getByText('[70,70]')).toBeInTheDocument();
  });

  it('the commit demo counts one commit per key and a change per step', async () => {
    const user = userEvent.setup();
    render(<sliderDemos.SliderCommitExample />);
    const thumb = screen.getByRole('slider', { name: 'Drag me, or press a key' });
    thumb.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByText(/onValueCommit calls:/)).toHaveTextContent('onValueChange calls: 2');
    expect(screen.getByText(/onValueCommit calls:/)).toHaveTextContent('onValueCommit calls: 2');
    expect(screen.getByText(/onValueCommit calls:/)).toHaveTextContent('[32]');
  });

  it('the controlled slider follows the outside buttons', () => {
    render(<sliderDemos.SliderControlledUncontrolledExample />);
    fireEvent.click(screen.getByRole('button', { name: 'Set 80' }));
    expect(screen.getByRole('slider', { name: 'Controlled (value)' })).toHaveValue('80');
    expect(screen.getByText('[80]')).toBeInTheDocument();
  });

  it('the value text demo prints the real aria-valuetext of each thumb', () => {
    render(<sliderDemos.SliderValueTextExample />);
    expect(screen.getByRole('slider', { name: 'No value text' })).not.toHaveAttribute(
      'aria-valuetext',
    );
    expect(screen.getByRole('slider', { name: 'formatOptions percent' })).toHaveAttribute(
      'aria-valuetext',
      '40%',
    );
    expect(screen.getByRole('slider', { name: 'getValueText' })).toHaveAttribute(
      'aria-valuetext',
      '3 days',
    );
    expect(screen.getByText(/aria-valuetext="3 days"/)).toBeInTheDocument();
  });

  it('the required slider never blocks the submit and the read-only one does not move', async () => {
    const user = userEvent.setup();
    const required = render(<sliderDemos.SliderInvalidRequiredExample />);
    const input = screen.getByRole('slider', { name: 'required' }) as HTMLInputElement;
    expect(input).toHaveAttribute('required');
    expect(input.validity.valid).toBe(true);
    required.unmount();
    render(<sliderDemos.SliderDisabledReadOnlyExample />);
    const readOnly = screen.getByRole('slider', { name: 'readOnly (try to drag or press a key)' });
    readOnly.focus();
    await user.keyboard('{ArrowRight}{End}');
    expect(readOnly).toHaveValue('40');
    expect(readOnly).toHaveAttribute('aria-readonly', 'true');
  });

  it('the orientation demo renders horizontal and vertical sliders side by side', () => {
    const { container } = render(<sliderDemos.SliderOrientationExample />);
    const orientations = Array.from(container.querySelectorAll('input[type="range"]')).map((el) =>
      el.getAttribute('aria-orientation'),
    );
    expect(orientations.filter((value) => value === 'vertical')).toHaveLength(3);
    expect(container.querySelector('[data-orientation="horizontal"]')).not.toBeNull();
  });

  it('the composition form submits one volume entry and two budget entries', () => {
    render(<sliderDemos.SliderCompositionExample />);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText(/"volume":"0.4"/)).toBeInTheDocument();
    expect(screen.getByText(/"budget":\["200","600"\]/)).toBeInTheDocument();
  });

  it('every axis demo renders every value of its axis', () => {
    const sizes = render(<sliderDemos.SliderSizesExample />);
    expect(sizes.container.querySelectorAll('input[type="range"]')).toHaveLength(3);
    sizes.unmount();
    const colors = render(<sliderDemos.SliderColorsExample />);
    expect(colors.container.querySelectorAll('input[type="range"]')).toHaveLength(5);
    colors.unmount();
    const radius = render(<sliderDemos.SliderRadiusExample />);
    expect(radius.container.querySelectorAll('input[type="range"]')).toHaveLength(5);
  });

  it('pins an explicit dir on each right-to-left pane', () => {
    const { container } = render(<sliderDemos.SliderRightToLeftExample />);
    expect(
      Array.from(container.querySelectorAll('[dir]')).map((el) => el.getAttribute('dir')),
    ).toEqual(expect.arrayContaining(['ltr', 'rtl']));
  });
});
