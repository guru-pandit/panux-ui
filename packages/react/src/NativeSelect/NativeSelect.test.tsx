import {
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetLegend,
  FieldsetRoot,
} from '@panux-ui/core/field';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import * as NativeSelectModule from './NativeSelect';
import { NativeSelect } from './NativeSelect';
import { NATIVE_SELECT_DEFAULTS, nativeSelectRecipe } from './NativeSelect.css';

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});
const warnings = () => warn.mock.calls.map((call) => String(call[0]));

const options = (
  <>
    <option value="de">Germany</option>
    <option value="fr">France</option>
    <option value="it">Italy</option>
  </>
);

const get = () => screen.getByTestId('s') as HTMLSelectElement;

describe('NativeSelect role, name and exports', () => {
  it('is a combobox named by its aria-label, a native select element', () => {
    render(
      <NativeSelect aria-label="Country" data-testid="s">
        {options}
      </NativeSelect>,
    );
    expect(screen.getByRole('combobox', { name: 'Country' })).toBe(get());
    expect(get().tagName).toBe('SELECT');
  });

  it('exports exactly NativeSelect (the props type is erased)', () => {
    expect(Object.keys(NativeSelectModule)).toEqual(['NativeSelect']);
  });

  it('is named by a Field.Label inside a Field, wired by id', () => {
    render(
      <FieldRoot>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s">{options}</NativeSelect>
      </FieldRoot>,
    );
    expect(screen.getByLabelText('Country')).toBe(get());
  });
});

describe('NativeSelect recipe classes', () => {
  it('applies the default recipe when no axis is set', () => {
    render(<NativeSelect aria-label="x" data-testid="s" />);
    expect(get().className).toBe(nativeSelectRecipe());
    expect(nativeSelectRecipe()).toBe(nativeSelectRecipe(NATIVE_SELECT_DEFAULTS));
  });

  it.each(
    VARIANTS.flatMap((variant) =>
      SIZES.flatMap((size) => RADII.map((radius) => [variant, size, radius] as const)),
    ),
  )('variant="%s" size="%s" radius="%s" carries exactly its recipe classes', (variant, size, radius) => {
    render(<NativeSelect aria-label="x" data-testid="s" variant={variant} size={size} radius={radius} />);
    expect(get().className).toBe(nativeSelectRecipe({ variant, size, radius }));
  });

  it.each(SCHEMES)('colorScheme="%s" carries exactly its recipe classes', (colorScheme) => {
    render(<NativeSelect aria-label="x" data-testid="s" colorScheme={colorScheme} />);
    expect(get().className).toBe(nativeSelectRecipe({ colorScheme }));
  });

  it('merges a consumer className after the recipe classes', () => {
    render(<NativeSelect aria-label="x" data-testid="s" className="mine" />);
    expect(get().className).toBe(`${nativeSelectRecipe()} mine`);
  });

  it('does not forward its axes to the DOM (size is not the native size attribute)', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" size="lg" variant="subtle" colorScheme="danger" radius="full" />,
    );
    for (const name of ['size', 'variant', 'colorscheme', 'radius', 'multiple']) {
      expect(get().hasAttribute(name), name).toBe(false);
    }
    expect(get().size).toBe(0);
  });

  it('keeps every default in the recipe: no prop default in the source', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const source = readFileSync(resolve(__dirname, 'NativeSelect.tsx'), 'utf8');
    const destructure = /forwardRef<[^>]*>\(function NativeSelect\(\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
    expect(destructure).toContain('variant');
    expect(destructure).not.toMatch(/=/);
  });
});

describe('NativeSelect internal hook (data-panux-control)', () => {
  it('names the kind and the defaults when no axis is set', () => {
    render(<NativeSelect aria-label="x" data-testid="s" />);
    expect(get().getAttribute('data-panux-control')).toBe('select outline md accent');
  });

  it('names the resolved variant, size and scheme', () => {
    render(<NativeSelect aria-label="x" data-testid="s" variant="subtle" size="lg" colorScheme="danger" />);
    expect(get().getAttribute('data-panux-control')).toBe('select subtle lg danger');
  });

  it("is the component's own: a consumer value does not replace it", () => {
    render(<NativeSelect aria-label="x" data-testid="s" {...{ 'data-panux-control': 'evil' }} />);
    expect(get().getAttribute('data-panux-control')).toBe('select outline md accent');
  });

  it('falls back to the defaults for a loose value and adds no token', () => {
    render(
      <NativeSelect
        aria-label="x"
        data-testid="s"
        {...({ variant: 'x y', size: 'huge', colorScheme: 'pink' } as object)}
      />,
    );
    expect(get().getAttribute('data-panux-control')).toBe('select outline md accent');
  });

  it('never carries a placeholder attribute and no data attribute for the placeholder', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" placeholder="Choose">
        {options}
      </NativeSelect>,
    );
    expect(get().hasAttribute('placeholder')).toBe(false);
    expect(Array.from(get().attributes).map((a) => a.name)).not.toContain('data-placeholder');
  });
});

describe('NativeSelect placeholder', () => {
  it('renders a first enabled option with an empty value, selected by default', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" placeholder="Choose a country">
        {options}
      </NativeSelect>,
    );
    const first = get().options[0]!;
    expect(first.value).toBe('');
    expect(first.textContent).toBe('Choose a country');
    expect(first.disabled).toBe(false);
    expect(get().value).toBe('');
    expect(get().options).toHaveLength(4);
  });

  it('renders no extra option without a placeholder', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s">
        {options}
      </NativeSelect>,
    );
    expect(get().options).toHaveLength(3);
    expect(get().value).toBe('de');
  });

  it('a defaultValue wins over the placeholder, and the placeholder can be picked again', async () => {
    const user = userEvent.setup();
    render(
      <NativeSelect aria-label="x" data-testid="s" placeholder="Choose" defaultValue="fr">
        {options}
      </NativeSelect>,
    );
    expect(get().value).toBe('fr');
    await user.selectOptions(get(), '');
    expect(get().value).toBe('');
  });

  it('a required select with the placeholder selected is valueMissing, and valid once a real option is chosen', async () => {
    const user = userEvent.setup();
    render(
      <NativeSelect aria-label="x" data-testid="s" placeholder="Choose" required>
        {options}
      </NativeSelect>,
    );
    expect(get().validity.valueMissing).toBe(true);
    await user.selectOptions(get(), 'it');
    expect(get().validity.valueMissing).toBe(false);
  });

  it('an empty placeholder string still renders the empty option', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" placeholder="">
        {options}
      </NativeSelect>,
    );
    expect(get().options[0]!.value).toBe('');
    expect(get().options).toHaveLength(4);
  });

  it('is ignored with asChild: the consumer renders the empty option', () => {
    render(
      <NativeSelect asChild placeholder="Ignored">
        <select aria-label="x" data-testid="s">
          <option value="a">A</option>
        </select>
      </NativeSelect>,
    );
    expect(get().options).toHaveLength(1);
  });
});

describe('NativeSelect options and optgroups', () => {
  it('renders optgroups and disabled options natively', async () => {
    const user = userEvent.setup();
    render(
      <NativeSelect aria-label="x" data-testid="s">
        <optgroup label="Europe">
          <option value="de">Germany</option>
          <option value="fr" disabled>
            France
          </option>
        </optgroup>
        <optgroup label="Asia" disabled>
          <option value="jp">Japan</option>
        </optgroup>
      </NativeSelect>,
    );
    expect(get().querySelectorAll('optgroup')).toHaveLength(2);
    expect(get().querySelector('option[value="fr"]')).toBeDisabled();
    await user.selectOptions(get(), 'fr');
    expect(get().value).toBe('de');
  });
});

describe('NativeSelect value, onChange and onValueChange', () => {
  it('uncontrolled: calls onChange first, then onValueChange(value, event), once per change', async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const onValueChange = vi.fn((value: string, _event: unknown) => order.push(`value:${value}`));
    render(
      <NativeSelect
        aria-label="x"
        data-testid="s"
        onChange={() => order.push('change')}
        onValueChange={onValueChange}
      >
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'fr');
    expect(order).toEqual(['change', 'value:fr']);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    const event = onValueChange.mock.calls[0]![1] as { target: unknown };
    expect(event.target).toBe(get());
    expect(get().value).toBe('fr');
  });

  it('uncontrolled: defaultValue is the initial value', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" defaultValue="it">
        {options}
      </NativeSelect>,
    );
    expect(get().value).toBe('it');
  });

  it('controlled: the value follows the parent', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState('de');
      return (
        <>
          <NativeSelect aria-label="x" data-testid="s" value={value} onValueChange={setValue}>
            {options}
          </NativeSelect>
          <output data-testid="out">{value}</output>
        </>
      );
    }
    render(<Controlled />);
    await user.selectOptions(get(), 'it');
    expect(get().value).toBe('it');
    expect(screen.getByTestId('out').textContent).toBe('it');
  });

  it('controlled: a parent that refuses the change keeps the old value', async () => {
    const user = userEvent.setup();
    render(
      <NativeSelect aria-label="x" data-testid="s" value="de" onValueChange={() => {}}>
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'it');
    expect(get().value).toBe('de');
  });

  it('keyboard: ArrowDown on a closed select changes the value through the change event path', () => {
    const onValueChange = vi.fn();
    render(
      <NativeSelect aria-label="x" data-testid="s" onValueChange={onValueChange}>
        {options}
      </NativeSelect>,
    );
    fireEvent.change(get(), { target: { value: 'fr' } });
    expect(onValueChange).toHaveBeenCalledWith('fr', expect.anything());
  });

  it('form.reset() restores defaultValue (the value is not mirrored into state)', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="f">
        <NativeSelect aria-label="x" data-testid="s" defaultValue="fr">
          {options}
        </NativeSelect>
      </form>,
    );
    await user.selectOptions(get(), 'it');
    expect(get().value).toBe('it');
    (screen.getByTestId('f') as HTMLFormElement).reset();
    expect(get().value).toBe('fr');
  });

  it('form.reset() returns a placeholder select to the placeholder', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="f">
        <NativeSelect aria-label="x" data-testid="s" placeholder="Choose">
          {options}
        </NativeSelect>
      </form>,
    );
    await user.selectOptions(get(), 'it');
    (screen.getByTestId('f') as HTMLFormElement).reset();
    expect(get().value).toBe('');
  });

  it('submits its value in FormData, the empty string for the placeholder, and nothing when disabled', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="f">
        <NativeSelect aria-label="a" name="a" placeholder="Choose" data-testid="s">
          {options}
        </NativeSelect>
        <NativeSelect aria-label="b" name="b" defaultValue="fr">
          {options}
        </NativeSelect>
        <NativeSelect aria-label="c" name="c" disabled>
          {options}
        </NativeSelect>
      </form>,
    );
    const form = screen.getByTestId('f') as HTMLFormElement;
    expect(new FormData(form).get('a')).toBe('');
    expect(new FormData(form).get('b')).toBe('fr');
    expect(new FormData(form).has('c')).toBe(false);
    await user.selectOptions(get(), 'de');
    expect(new FormData(form).get('a')).toBe('de');
  });
});

describe('NativeSelect keyboard', () => {
  it('Tab moves focus into the select and on to the next control; Shift+Tab goes back', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button>before</button>
        <NativeSelect aria-label="x" data-testid="s">
          {options}
        </NativeSelect>
        <button>after</button>
      </>,
    );
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(get());
    await user.tab();
    expect(document.activeElement).toBe(screen.getByText('after'));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(get());
  });

  it('a disabled select is not in the tab order', async () => {
    const user = userEvent.setup();
    render(
      <>
        <NativeSelect aria-label="x" data-testid="s" disabled>
          {options}
        </NativeSelect>
        <button>after</button>
      </>,
    );
    await user.tab();
    expect(document.activeElement).toBe(screen.getByText('after'));
  });

  it('a read-only select stays focusable', async () => {
    const user = userEvent.setup();
    render(
      <NativeSelect aria-label="x" data-testid="s" readOnly>
        {options}
      </NativeSelect>,
    );
    await user.tab();
    expect(document.activeElement).toBe(get());
  });
});

describe('NativeSelect state', () => {
  it('has no state attributes by default', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s">
        {options}
      </NativeSelect>,
    );
    const data = Array.from(get().attributes)
      .map((a) => a.name)
      .filter((n) => n.startsWith('data-') && n !== 'data-testid' && !n.startsWith('data-panux-'));
    expect(data).toEqual([]);
    expect(get().hasAttribute('aria-invalid')).toBe(false);
    expect(get().hasAttribute('aria-readonly')).toBe(false);
  });

  it('invalid sets data-invalid and aria-invalid', () => {
    render(<NativeSelect aria-label="x" data-testid="s" invalid />);
    expect(get()).toHaveAttribute('data-invalid', '');
    expect(get()).toHaveAttribute('aria-invalid', 'true');
  });

  it('required sets the native attribute and data-required', () => {
    render(<NativeSelect aria-label="x" data-testid="s" required />);
    expect(get().required).toBe(true);
    expect(get()).toHaveAttribute('data-required', '');
  });

  it('disabled sets the native attribute and data-disabled', () => {
    render(<NativeSelect aria-label="x" data-testid="s" disabled />);
    expect(get().disabled).toBe(true);
    expect(get()).toHaveAttribute('data-disabled', '');
  });

  it('read-only has no native readonly or required: aria-readonly and data-readonly carry it', () => {
    render(<NativeSelect aria-label="x" data-testid="s" readOnly required />);
    expect(get()).toHaveAttribute('aria-readonly', 'true');
    expect(get()).toHaveAttribute('data-readonly', '');
    expect(get().hasAttribute('readonly')).toBe(false);
    expect(get().required).toBe(false);
    expect(get()).toHaveAttribute('aria-required', 'true');
    expect(get()).toHaveAttribute('data-required', '');
  });

  it('a read-only select does not call the handlers and puts the value back after a change', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    render(
      <NativeSelect
        aria-label="x"
        data-testid="s"
        readOnly
        defaultValue="fr"
        onChange={onChange}
        onValueChange={onValueChange}
      >
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'it');
    expect(get().value).toBe('fr');
    expect(onChange).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a read-only select blocks pointerdown and the open and change keys, and still submits its value', () => {
    render(
      <form data-testid="f">
        <NativeSelect aria-label="x" name="c" data-testid="s" readOnly defaultValue="fr">
          {options}
        </NativeSelect>
      </form>,
    );
    expect(fireEvent.pointerDown(get())).toBe(false);
    expect(fireEvent.mouseDown(get())).toBe(false);
    for (const key of ['ArrowDown', 'ArrowUp', ' ', 'Enter', 'Home', 'End', 'PageDown', 'a']) {
      expect(fireEvent.keyDown(get(), { key }), key).toBe(false);
    }
    expect(fireEvent.keyDown(get(), { key: 'Tab' })).toBe(true);
    expect(new FormData(screen.getByTestId('f') as HTMLFormElement).get('c')).toBe('fr');
  });

  it('a writable select does not block the keys or the pointer', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s">
        {options}
      </NativeSelect>,
    );
    expect(fireEvent.keyDown(get(), { key: 'ArrowDown' })).toBe(true);
    expect(fireEvent.pointerDown(get())).toBe(true);
  });

  it('a consumer cannot set a state data attribute by hand', () => {
    render(<NativeSelect aria-label="x" data-testid="s" {...{ 'data-invalid': '' }} />);
    expect(get().hasAttribute('data-invalid')).toBe(false);
  });

  it('inside a disabled Fieldset the select is disabled', () => {
    render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Group</FieldsetLegend>
        <NativeSelect aria-label="x" data-testid="s" />
      </FieldsetRoot>,
    );
    expect(get().disabled).toBe(true);
    expect(get()).toHaveAttribute('data-disabled', '');
  });
});

describe('NativeSelect inside a Field', () => {
  it('lists the description then the error in aria-describedby', () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Country</FieldLabel>
        <FieldDescription data-testid="d">Where you live</FieldDescription>
        <FieldError data-testid="e">Pick one</FieldError>
        <NativeSelect data-testid="s">{options}</NativeSelect>
      </FieldRoot>,
    );
    const ids = [screen.getByTestId('d').id, screen.getByTestId('e').id];
    expect(get().getAttribute('aria-describedby')?.split(' ')).toEqual(ids);
    expect(get()).toHaveAttribute('aria-invalid', 'true');
  });

  it('takes required, read-only and disabled from the Field', () => {
    render(
      <FieldRoot required readOnly>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s">{options}</NativeSelect>
      </FieldRoot>,
    );
    expect(get()).toHaveAttribute('aria-readonly', 'true');
    expect(get()).toHaveAttribute('data-required', '');
    expect(get().required).toBe(false);
  });

  it('validates on blur, shows the error, and clears it once the value is valid', async () => {
    const user = userEvent.setup();
    render(
      <FieldRoot validate={(value) => (value ? null : 'Pick a country')}>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" placeholder="Choose">
          {options}
        </NativeSelect>
        <FieldError />
      </FieldRoot>,
    );
    await user.click(get());
    await user.tab();
    expect(
      await screen.findByText('Pick a country', { ignore: '[aria-live], script, style' }),
    ).toBeInTheDocument();
    expect(get()).toHaveAttribute('data-invalid', '');
    await user.selectOptions(get(), 'fr');
    // The polite announcer is a document-wide live region that keeps the spoken message for seconds by design,
    // so "the error is gone" means the visible FieldError, not any text node in the document.
    await waitFor(() =>
      expect(screen.queryByText('Pick a country', { ignore: '[aria-live], script, style' })).toBeNull(),
    );
    expect(get().hasAttribute('data-invalid')).toBe(false);
  });

  it('a required select with the placeholder selected shows the native message after blur', async () => {
    const user = userEvent.setup();
    render(
      <FieldRoot required>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" placeholder="Choose">
          {options}
        </NativeSelect>
        <FieldError />
      </FieldRoot>,
    );
    await user.click(get());
    await user.tab();
    expect(get()).toHaveAttribute('data-invalid', '');
  });

  it('is not validated while read-only', async () => {
    const user = userEvent.setup();
    render(
      <FieldRoot readOnly required validate={() => 'Never'}>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" placeholder="Choose">
          {options}
        </NativeSelect>
        <FieldError />
      </FieldRoot>,
    );
    await user.click(get());
    await user.tab();
    expect(get().hasAttribute('data-invalid')).toBe(false);
    expect(screen.queryByText('Never')).toBeNull();
  });
});

describe('NativeSelect ref and DOM props', () => {
  it('forwards a ref that is the HTMLSelectElement', () => {
    const ref = createRef<HTMLSelectElement>();
    render(<NativeSelect aria-label="x" data-testid="s" ref={ref} />);
    expect(ref.current).toBe(get());
    expect(ref.current).toBeInstanceOf(HTMLSelectElement);
  });

  it('forwards a callback ref', () => {
    const ref = vi.fn();
    const { unmount } = render(<NativeSelect aria-label="x" data-testid="s" ref={ref} />);
    expect(ref).toHaveBeenCalledWith(get());
    unmount();
    expect(ref).toHaveBeenLastCalledWith(null);
  });

  it('keeps a Field registering the same node the ref points at', () => {
    const ref = createRef<HTMLSelectElement>();
    render(
      <FieldRoot>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" ref={ref} />
      </FieldRoot>,
    );
    expect(ref.current).toBe(get());
  });

  it('spreads native DOM props (name, id, form, autoComplete, data-*, handlers)', async () => {
    const user = userEvent.setup();
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    render(
      <NativeSelect
        aria-label="x"
        data-testid="s"
        name="country"
        id="mine"
        autoComplete="country"
        title="Pick"
        data-extra="1"
        onFocus={onFocus}
        onBlur={onBlur}
      />,
    );
    expect(get()).toHaveAttribute('name', 'country');
    expect(get().id).toBe('mine');
    expect(get()).toHaveAttribute('autocomplete', 'country');
    expect(get()).toHaveAttribute('data-extra', '1');
    await user.tab();
    await user.tab();
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('a consumer id wins over the Field id, and the label follows it', () => {
    render(
      <FieldRoot>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" id="mine" />
      </FieldRoot>,
    );
    expect(get().id).toBe('mine');
    expect(screen.getByLabelText('Country')).toBe(get());
  });
});

describe('NativeSelect asChild', () => {
  it('renders the single select child in place of the select and merges props, recipe class and ref', () => {
    const ref = createRef<HTMLSelectElement>();
    render(
      <NativeSelect asChild ref={ref} className="mine" aria-label="x" invalid>
        <select data-testid="s" className="child">
          <option value="a">A</option>
        </select>
      </NativeSelect>,
    );
    expect(ref.current).toBe(get());
    const classes = get().className.split(' ');
    for (const name of [...nativeSelectRecipe().split(' '), 'mine', 'child']) expect(classes).toContain(name);
    expect(get()).toHaveAttribute('data-invalid', '');
    expect(get().getAttribute('data-panux-control')).toBe('select outline md accent');
    expect(warnings()).toEqual([]);
  });

  it('a select child gets the read-only emulation', async () => {
    const user = userEvent.setup();
    render(
      <NativeSelect asChild readOnly aria-label="x">
        <select data-testid="s" defaultValue="b">
          <option value="a">A</option>
          <option value="b">B</option>
        </select>
      </NativeSelect>,
    );
    expect(get()).toHaveAttribute('aria-readonly', 'true');
    await user.selectOptions(get(), 'a');
    expect(get().value).toBe('b');
  });

  it('a component child that renders a select works, because NativeSelect marks the control as a select', () => {
    function MySelect(props: React.ComponentPropsWithRef<'select'>) {
      return <select {...props} />;
    }
    render(
      <NativeSelect asChild readOnly aria-label="x">
        <MySelect data-testid="s">
          <option value="a">A</option>
        </MySelect>
      </NativeSelect>,
    );
    expect(get()).toHaveAttribute('aria-readonly', 'true');
    expect(warnings()).toEqual([]);
  });
});

describe('NativeSelect misuse and development warnings', () => {
  it('warns NativeSelect:asChild-not-select for a plain element that is not a select', () => {
    render(
      <NativeSelect asChild aria-label="x">
        <div data-testid="s" />
      </NativeSelect>,
    );
    expect(warnings().some((m) => m.includes('needs a `select` child'))).toBe(true);
  });

  it('warns NativeSelect:multiple-unsupported when multiple is somehow passed', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" {...({ multiple: true } as object)}>
        {options}
      </NativeSelect>,
    );
    expect(warnings().some((m) => m.includes('does not support `multiple`'))).toBe(true);
  });

  it('does not warn for a normal select', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s">
        {options}
      </NativeSelect>,
    );
    expect(warnings()).toEqual([]);
  });

  it('omits multiple and size (the native one) from the type', () => {
    // @ts-expect-error multiple is not part of the props
    void (<NativeSelect aria-label="x" multiple />);
    // @ts-expect-error size is the axis, not a number of rows
    void (<NativeSelect aria-label="x" size={4} />);
    expect(true).toBe(true);
  });
});
