import { FieldDescription, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as SelectModule from './Select';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
  type SelectTriggerProps,
} from './Select';
import {
  SELECT_DEFAULTS,
  selectContent,
  selectGroup,
  selectIcon,
  selectItem,
  selectItemIndicator,
  selectItemText,
  selectLabel,
  selectSeparator,
  selectTriggerRecipe,
  selectValue,
  selectViewport,
} from './Select.css';

const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;

const FRUITS = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry', disabled: true },
  { value: 'date', label: 'Date' },
];

beforeEach(() => {
  // A throwing render logs through React; keep the output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

/** A full select: Root, Trigger (Value, Icon), Content, Viewport and one Item per fruit, each with a test id. */
function Full({
  trigger,
  ...root
}: ComponentProps<typeof SelectRoot> & { trigger?: Omit<SelectTriggerProps, 'children'> }) {
  return (
    <Select.Root {...root}>
      <Select.Trigger data-testid="trigger" aria-label="Fruit" {...trigger}>
        <Select.Value data-testid="value" placeholder="Pick a fruit" />
        <Select.Icon data-testid="icon" />
      </Select.Trigger>
      <Select.Content data-testid="content">
        <Select.Viewport data-testid="viewport">
          {FRUITS.map((fruit) => (
            <Select.Item key={fruit.value} value={fruit.value} disabled={fruit.disabled} data-testid={`item-${fruit.value}`}>
              <Select.ItemText>{fruit.label}</Select.ItemText>
              <Select.ItemIndicator data-testid={`check-${fruit.value}`} />
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Root>
  );
}

const trigger = () => screen.getByTestId('trigger') as HTMLButtonElement;
const content = () => screen.getByTestId('content');
const item = (value: string) => screen.getByTestId(`item-${value}`);
const nativeSelect = () => document.querySelector('select[data-panux-select-native]') as HTMLSelectElement;
const isOpen = () => trigger().getAttribute('aria-expanded') === 'true';

describe('Select exports', () => {
  it('exports the parts as named exports and as a compound namespace, and nothing else at runtime', () => {
    expect(Object.keys(SelectModule).sort()).toEqual([
      'Select',
      'SelectContent',
      'SelectGroup',
      'SelectIcon',
      'SelectItem',
      'SelectItemIndicator',
      'SelectItemText',
      'SelectLabel',
      'SelectRoot',
      'SelectSeparator',
      'SelectTrigger',
      'SelectValue',
      'SelectViewport',
    ]);
    expect(Select.Root).toBe(SelectRoot);
    expect(Select.Trigger).toBe(SelectTrigger);
    expect(Select.Value).toBe(SelectValue);
    expect(Select.Icon).toBe(SelectIcon);
    expect(Select.Content).toBe(SelectContent);
    expect(Select.Viewport).toBe(SelectViewport);
    expect(Select.Item).toBe(SelectItem);
    expect(Select.ItemText).toBe(SelectItemText);
    expect(Select.ItemIndicator).toBe(SelectItemIndicator);
    expect(Select.Group).toBe(SelectGroup);
    expect(Select.Label).toBe(SelectLabel);
    expect(Select.Separator).toBe(SelectSeparator);
  });
});

describe('Select structure and recipe classes', () => {
  it('renders the combobox trigger with the recipe classes and the parts with their own classes', async () => {
    render(<Full defaultValue="banana" />);
    expect(trigger()).toHaveAttribute('role', 'combobox');
    expect(trigger()).toHaveAttribute('type', 'button');
    expect(trigger().className).toBe(selectTriggerRecipe());
    expect(selectTriggerRecipe()).toBe(selectTriggerRecipe(SELECT_DEFAULTS));
    expect(screen.getByTestId('value').className).toBe(selectValue);
    expect(screen.getByTestId('icon').className).toBe(selectIcon);
    expect(content().className).toBe(selectContent);
    expect(screen.getByTestId('viewport').className).toBe(selectViewport);
    expect(screen.getByTestId('viewport')).toHaveAttribute('role', 'listbox');
    expect(item('apple').className).toBe(selectItem);
    expect(item('apple').querySelector(`.${selectItemText}`)).not.toBeNull();
    expect(screen.getByTestId('check-banana').className).toBe(selectItemIndicator);
  });

  it('renders Select.Root with no element of its own: only the hidden native select sits beside the trigger', () => {
    const { container } = render(
      <Select.Root>
        <Select.Trigger aria-label="x" />
      </Select.Root>,
    );
    expect(container.children).toHaveLength(2);
    expect(container.children[0]!.tagName).toBe('BUTTON');
    expect(container.children[1]!.tagName).toBe('SELECT');
  });

  it('draws the private chevron in the icon by default, and the private check only on the selected row', () => {
    render(<Full defaultValue="banana" />);
    const chevron = screen.getByTestId('icon').querySelector('svg');
    expect(chevron).toHaveAttribute('data-panux-toggle-glyph', 'chevron');
    expect(chevron).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('check-banana').querySelector('svg')).toHaveAttribute('data-panux-toggle-glyph', 'check');
    expect(screen.queryByTestId('check-apple')).toBeNull();
  });

  it('lets children replace the glyphs (and asChild keeps the child)', () => {
    render(
      <Select.Root defaultValue="a">
        <Select.Trigger aria-label="x">
          <Select.Icon data-testid="icon">v</Select.Icon>
          <Select.Icon asChild>
            <b data-testid="own">own</b>
          </Select.Icon>
        </Select.Trigger>
        <Select.Content>
          <Select.Viewport>
            <Select.Item value="a">
              <Select.ItemText>A</Select.ItemText>
              <Select.ItemIndicator data-testid="check">ok</Select.ItemIndicator>
            </Select.Item>
          </Select.Viewport>
        </Select.Content>
      </Select.Root>,
    );
    expect(screen.getByTestId('icon')).toHaveTextContent('v');
    expect(screen.getByTestId('icon').querySelector('svg')).toBeNull();
    expect(screen.getByTestId('own').tagName).toBe('B');
    expect(screen.getByTestId('own').className).toContain(selectIcon);
    expect(screen.getByTestId('check')).toHaveTextContent('ok');
  });

  it.each(VARIANTS.flatMap((variant) => SIZES.map((size) => [variant, size] as const)))(
    'variant="%s" size="%s" carries exactly its recipe classes',
    (variant, size) => {
      render(<Full trigger={{ variant, size }} />);
      expect(trigger().className).toBe(selectTriggerRecipe({ variant, size }));
    },
  );

  it.each(RADII)('radius="%s" carries exactly its recipe classes', (radius) => {
    render(<Full trigger={{ radius }} />);
    expect(trigger().className).toBe(selectTriggerRecipe({ radius }));
  });

  it.each(SCHEMES)('colorScheme="%s" carries exactly its recipe classes', (colorScheme) => {
    render(<Full trigger={{ colorScheme }} />);
    expect(trigger().className).toBe(selectTriggerRecipe({ colorScheme }));
  });

  it('merges a consumer className after the recipe classes on every part', () => {
    render(
      <Select.Root defaultValue="a" defaultOpen>
        <Select.Trigger data-testid="t" aria-label="x" className="mine-t">
          <Select.Value data-testid="v" className="mine-v" />
          <Select.Icon data-testid="i" className="mine-i" />
        </Select.Trigger>
        <Select.Content data-testid="c" className="mine-c">
          <Select.Viewport data-testid="vp" className="mine-vp">
            <Select.Group data-testid="g" className="mine-g">
              <Select.Label data-testid="l" className="mine-l">
                Group
              </Select.Label>
              <Select.Item value="a" data-testid="it" className="mine-it">
                <Select.ItemText data-testid="tx" className="mine-tx">
                  A
                </Select.ItemText>
                <Select.ItemIndicator data-testid="in" className="mine-in" />
              </Select.Item>
            </Select.Group>
            <Select.Separator data-testid="s" className="mine-s" />
          </Select.Viewport>
        </Select.Content>
      </Select.Root>,
    );
    const expected: Record<string, string> = {
      t: `${selectTriggerRecipe()} mine-t`,
      v: `${selectValue} mine-v`,
      i: `${selectIcon} mine-i`,
      c: `${selectContent} mine-c`,
      vp: `${selectViewport} mine-vp`,
      g: `${selectGroup} mine-g`,
      l: `${selectLabel} mine-l`,
      it: `${selectItem} mine-it`,
      tx: `${selectItemText} mine-tx`,
      in: `${selectItemIndicator} mine-in`,
      s: `${selectSeparator} mine-s`,
    };
    for (const [id, className] of Object.entries(expected)) {
      expect(screen.getByTestId(id).className, id).toBe(className);
    }
  });

  it('does not forward its axes to the DOM and writes no inline style on the trigger', () => {
    render(<Full trigger={{ variant: 'subtle', size: 'lg', radius: 'full', colorScheme: 'danger' }} />);
    for (const name of ['variant', 'size', 'radius', 'colorscheme']) {
      expect(trigger().hasAttribute(name), name).toBe(false);
    }
    expect(trigger().hasAttribute('style')).toBe(false);
  });

  it('keeps every default in the recipe: no prop default in the source', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const source = readFileSync(resolve(__dirname, 'Select.tsx'), 'utf8');
    expect(source).not.toMatch(/\b(variant|size|radius|colorScheme)\s*=\s*['"]/);
  });
});

describe('Select look hook', () => {
  it('names the kind and the resolved axes in the reserved hook, with the defaults for what is missing', () => {
    render(<Full />);
    expect(trigger()).toHaveAttribute(
      'data-panux-control',
      `select ${SELECT_DEFAULTS.variant} ${SELECT_DEFAULTS.size} ${SELECT_DEFAULTS.colorScheme} radius-${SELECT_DEFAULTS.radius}`,
    );
  });

  it.each(SCHEMES)('writes the axes into the hook: subtle lg %s radius-full', (colorScheme) => {
    render(<Full trigger={{ variant: 'subtle', size: 'lg', colorScheme, radius: 'full' }} />);
    expect(trigger()).toHaveAttribute('data-panux-control', `select subtle lg ${colorScheme} radius-full`);
  });

  it('never lets a loose value add a token to the hook', () => {
    render(<Full trigger={{ size: 'md lg' as never, colorScheme: 'x y' as never, radius: 'a b' as never }} />);
    expect(trigger()).toHaveAttribute('data-panux-control', 'select outline md accent radius-md');
  });

  it('the portaled list copies the hook so it follows the trigger size, scheme and radius', async () => {
    render(<Full trigger={{ size: 'lg', colorScheme: 'danger', radius: 'sm' }} />);
    expect(content()).toHaveAttribute('data-panux-select-trigger', 'select outline lg danger radius-sm');
  });
});

describe('Select refs, DOM props and asChild', () => {
  it('forwards a ref and spreads DOM props on every part except the Root', () => {
    const refs = {
      trigger: createRef<HTMLButtonElement>(),
      value: createRef<HTMLSpanElement>(),
      icon: createRef<HTMLSpanElement>(),
      content: createRef<HTMLDivElement>(),
      viewport: createRef<HTMLDivElement>(),
      group: createRef<HTMLDivElement>(),
      label: createRef<HTMLDivElement>(),
      item: createRef<HTMLDivElement>(),
      text: createRef<HTMLSpanElement>(),
      indicator: createRef<HTMLSpanElement>(),
      separator: createRef<HTMLDivElement>(),
    };
    render(
      <Select.Root defaultValue="a" defaultOpen>
        <Select.Trigger ref={refs.trigger} aria-label="x" data-extra="t" title="tt">
          <Select.Value ref={refs.value} data-extra="v" />
          <Select.Icon ref={refs.icon} data-extra="i" />
        </Select.Trigger>
        <Select.Content ref={refs.content} data-extra="c">
          <Select.Viewport ref={refs.viewport} data-extra="vp">
            <Select.Group ref={refs.group} data-extra="g">
              <Select.Label ref={refs.label} data-extra="l">
                G
              </Select.Label>
              <Select.Item ref={refs.item} value="a" data-extra="it">
                <Select.ItemText ref={refs.text} data-extra="tx">
                  A
                </Select.ItemText>
                <Select.ItemIndicator ref={refs.indicator} data-extra="in" />
              </Select.Item>
            </Select.Group>
            <Select.Separator ref={refs.separator} data-extra="s" />
          </Select.Viewport>
        </Select.Content>
      </Select.Root>,
    );
    for (const [name, ref] of Object.entries(refs)) {
      expect(ref.current, name).toBeInstanceOf(HTMLElement);
      expect(ref.current!.hasAttribute('data-extra'), name).toBe(true);
    }
    expect(refs.trigger.current).toBeInstanceOf(HTMLButtonElement);
    expect(refs.trigger.current).toHaveAttribute('title', 'tt');
    expect(refs.item.current).toHaveAttribute('role', 'option');
  });

  it('supports asChild on every part', () => {
    render(
      <Select.Root defaultValue="a" defaultOpen>
        <Select.Trigger asChild>
          <button data-testid="t" aria-label="x" className="own-t">
            <Select.Value asChild>
              <em data-testid="v" />
            </Select.Value>
          </button>
        </Select.Trigger>
        <Select.Content asChild>
          <section data-testid="c">
            <Select.Viewport asChild>
              <ul data-testid="vp">
                <Select.Group asChild>
                  <li data-testid="g">
                    <Select.Label asChild>
                      <h4 data-testid="l">G</h4>
                    </Select.Label>
                    <Select.Item value="a" asChild>
                      <p data-testid="it">
                        <Select.ItemText asChild>
                          <i data-testid="tx">A</i>
                        </Select.ItemText>
                      </p>
                    </Select.Item>
                  </li>
                </Select.Group>
                <Select.Separator asChild>
                  <hr data-testid="s" />
                </Select.Separator>
              </ul>
            </Select.Viewport>
          </section>
        </Select.Content>
      </Select.Root>,
    );
    expect(screen.getByTestId('t').tagName).toBe('BUTTON');
    expect(screen.getByTestId('t').className).toContain('own-t');
    expect(screen.getByTestId('t').className).toContain(selectTriggerRecipe());
    expect(screen.getByTestId('t')).toHaveAttribute('role', 'combobox');
    expect(screen.getByTestId('v').tagName).toBe('EM');
    expect(screen.getByTestId('v')).toHaveTextContent('A');
    expect(screen.getByTestId('c').tagName).toBe('SECTION');
    expect(screen.getByTestId('c').className).toBe(selectContent);
    expect(screen.getByTestId('vp').tagName).toBe('UL');
    expect(screen.getByTestId('vp')).toHaveAttribute('role', 'listbox');
    expect(screen.getByTestId('g').tagName).toBe('LI');
    expect(screen.getByTestId('l').tagName).toBe('H4');
    expect(screen.getByTestId('it').tagName).toBe('P');
    expect(screen.getByTestId('it')).toHaveAttribute('role', 'option');
    expect(screen.getByTestId('it').className).toBe(selectItem);
    expect(screen.getByTestId('tx').className).toBe(selectItemText);
    expect(screen.getByTestId('s').tagName).toBe('HR');
    expect(screen.getByTestId('s')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('Select compound misuse', () => {
  it.each([
    ['Select.Trigger', () => <Select.Trigger />],
    ['Select.Value', () => <Select.Value />],
    ['Select.Icon', () => <Select.Icon />],
    ['Select.Content', () => <Select.Content />],
    ['Select.Viewport', () => <Select.Viewport />],
    ['Select.Item', () => <Select.Item value="a" />],
    ['Select.Group', () => <Select.Group />],
    ['Select.Separator', () => <Select.Separator />],
  ])('%s throws a clear error outside Select.Root', (part, ui) => {
    expect(() => render(ui())).toThrowError(new RegExp(`${part.replace('.', '\\.')}.*Select\\.Root`));
  });

  it('Select.ItemText and Select.ItemIndicator throw outside Select.Item, and Select.Label outside Select.Group', () => {
    const inRoot = (node: React.ReactNode) => (
      <Select.Root>
        <Select.Trigger aria-label="x" />
        {node}
      </Select.Root>
    );
    expect(() => render(inRoot(<Select.ItemText>x</Select.ItemText>))).toThrowError(/Select\.ItemText.*Select\.Item/);
    expect(() => render(inRoot(<Select.ItemIndicator />))).toThrowError(/Select\.ItemIndicator.*Select\.Item/);
    expect(() => render(inRoot(<Select.Label>x</Select.Label>))).toThrowError(/Select\.Label.*Select\.Group/);
  });
});

describe('Select keyboard smoke', () => {
  it('opens with ArrowDown, moves the highlight, selects with Enter and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Full onValueChange={onValueChange} />);
    trigger().focus();
    await user.keyboard('{ArrowDown}');
    expect(isOpen()).toBe(true);
    expect(content()).toHaveAttribute('data-state', 'open');
    expect(item('apple')).toHaveAttribute('data-highlighted');
    await user.keyboard('{ArrowDown}');
    expect(item('banana')).toHaveAttribute('data-highlighted');
    expect(trigger()).toHaveAttribute('aria-activedescendant', item('banana').id);
    await user.keyboard('{Enter}');
    expect(isOpen()).toBe(false);
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
    expect(trigger()).toHaveFocus();
  });

  it('skips a disabled item, closes with Escape without changing the value, and finds items by typeahead', async () => {
    const user = userEvent.setup();
    render(<Full defaultValue="banana" />);
    trigger().focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(item('date')).toHaveAttribute('data-highlighted');
    expect(item('cherry')).not.toHaveAttribute('data-highlighted');
    await user.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
    await user.keyboard('d');
    expect(isOpen()).toBe(true);
    expect(item('date')).toHaveAttribute('data-highlighted');
  });

  it('opens on a mouse press, selects on a click on an item and shows the selected row state', async () => {
    const user = userEvent.setup();
    render(<Full />);
    await user.click(trigger());
    expect(isOpen()).toBe(true);
    await user.click(item('date'));
    expect(isOpen()).toBe(false);
    expect(screen.getByTestId('value')).toHaveTextContent('Date');
    expect(item('date')).toHaveAttribute('data-selected');
    expect(item('date')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('value')).not.toHaveAttribute('data-placeholder');
  });
});

describe('Select state props', () => {
  it('shows the placeholder (and data-placeholder) while nothing is selected', () => {
    render(<Full />);
    expect(screen.getByTestId('value')).toHaveTextContent('Pick a fruit');
    expect(screen.getByTestId('value')).toHaveAttribute('data-placeholder');
    expect(trigger()).toHaveAttribute('data-placeholder');
  });

  it('is uncontrolled with defaultValue and reports a change once', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Full defaultValue="apple" onValueChange={onValueChange} />);
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
    await user.click(trigger());
    await user.click(item('banana'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('banana');
    expect(screen.getByTestId('value')).toHaveTextContent('Banana');
  });

  it('is controlled with value: it follows the prop and reports the request without changing', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Full value="apple" onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(item('date'));
    expect(onValueChange).toHaveBeenCalledWith('date');
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
    rerender(<Full value="date" onValueChange={onValueChange} />);
    expect(screen.getByTestId('value')).toHaveTextContent('Date');
  });

  it('works controlled through state, and the open state is controllable too', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState('banana');
      const [open, setOpen] = useState(false);
      return (
        <>
          <Full
            value={value}
            onValueChange={setValue}
            open={open}
            onOpenChange={(next) => {
              onOpenChange(next);
              setOpen(next);
            }}
          />
          <output data-testid="out">{value}</output>
        </>
      );
    }
    render(<Controlled />);
    await user.click(trigger());
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(isOpen()).toBe(true);
    await user.click(item('apple'));
    expect(screen.getByTestId('out')).toHaveTextContent('apple');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(isOpen()).toBe(false);
  });

  it('opens by default with defaultOpen', () => {
    render(<Full defaultOpen />);
    expect(isOpen()).toBe(true);
    expect(content()).not.toHaveAttribute('hidden');
  });

  it('does not open while disabled or read-only, and says so with data attributes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Full disabled />);
    expect(trigger()).toBeDisabled();
    expect(trigger()).toHaveAttribute('data-disabled');
    await user.click(trigger());
    expect(isOpen()).toBe(false);
    rerender(<Full readOnly defaultValue="apple" />);
    expect(trigger()).toHaveAttribute('aria-readonly', 'true');
    expect(trigger()).toHaveAttribute('data-readonly');
    trigger().focus();
    await user.keyboard('{ArrowDown}');
    expect(isOpen()).toBe(false);
    rerender(<Full invalid required />);
    expect(trigger()).toHaveAttribute('aria-invalid', 'true');
    expect(trigger()).toHaveAttribute('data-invalid');
    expect(trigger()).toHaveAttribute('aria-required', 'true');
    expect(trigger()).toHaveAttribute('data-required');
  });
});

describe('Select in a form', () => {
  it('submits the value under its name through the hidden native select, and starts empty', () => {
    render(
      <form data-testid="form">
        <Full name="fruit" defaultValue="date" />
      </form>,
    );
    expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('fruit')).toBe('date');
    expect(nativeSelect()).toHaveAttribute('aria-hidden', 'true');
    expect(nativeSelect().tabIndex).toBe(-1);
  });

  it('submits the chosen value, and a form reset returns an uncontrolled select to its default', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <Full name="fruit" defaultValue="apple" />
        <button type="reset">Reset</button>
      </form>,
    );
    const form = screen.getByTestId('form') as HTMLFormElement;
    await user.click(trigger());
    await user.click(item('banana'));
    expect(new FormData(form).get('fruit')).toBe('banana');
    await user.click(screen.getByText('Reset'));
    expect(new FormData(form).get('fruit')).toBe('apple');
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
  });

  it('is invalid through the native validity when required and empty, and focus lands on the trigger', () => {
    render(
      <form data-testid="form">
        <Full name="fruit" required />
      </form>,
    );
    expect(nativeSelect().required).toBe(true);
    expect(nativeSelect().validity.valueMissing).toBe(true);
    act(() => nativeSelect().focus());
    expect(trigger()).toHaveFocus();
  });
});

describe('Select in a Field', () => {
  it('is named by the Field label, which focuses the trigger without opening the list', async () => {
    const user = userEvent.setup();
    render(
      <FieldRoot>
        <FieldLabel>Favourite fruit</FieldLabel>
        <FieldDescription>Pick one</FieldDescription>
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value placeholder="Pick a fruit" />
            <Select.Icon />
          </Select.Trigger>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="a" data-testid="item-a">
                <Select.ItemText>A</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
      </FieldRoot>,
    );
    expect(screen.getByRole('combobox', { name: 'Favourite fruit' })).toBe(trigger());
    expect(trigger()).toHaveAccessibleDescription('Pick one');
    await user.click(screen.getByText('Favourite fruit'));
    expect(trigger()).toHaveFocus();
    expect(isOpen()).toBe(false);
    expect(screen.getByRole('listbox', { hidden: true })).toHaveAttribute('aria-labelledby');
  });

  it('takes the invalid state of the Field into the trigger', () => {
    render(
      <FieldRoot invalid>
        <FieldLabel>Fruit</FieldLabel>
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      </FieldRoot>,
    );
    expect(trigger()).toHaveAttribute('data-invalid');
    expect(trigger()).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('Select groups and separators', () => {
  it('renders a labelled group, a separator and a disabled group', async () => {
    const user = userEvent.setup();
    render(
      <Select.Root>
        <Select.Trigger data-testid="trigger" aria-label="Food">
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Content>
          <Select.Viewport>
            <Select.Group data-testid="g1">
              <Select.Label>Fruit</Select.Label>
              <Select.Item value="apple" data-testid="item-apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Group>
            <Select.Separator data-testid="sep" />
            <Select.Group disabled data-testid="g2">
              <Select.Label>Vegetables</Select.Label>
              <Select.Item value="kale" data-testid="item-kale">
                <Select.ItemText>Kale</Select.ItemText>
              </Select.Item>
            </Select.Group>
          </Select.Viewport>
        </Select.Content>
      </Select.Root>,
    );
    expect(screen.getByTestId('g1')).toHaveAttribute('role', 'group');
    expect(screen.getByTestId('g1')).toHaveAccessibleName('Fruit');
    expect(screen.getByTestId('sep')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('g2')).toHaveAttribute('data-disabled');
    expect(item('kale')).toHaveAttribute('data-disabled');
    expect(item('kale')).toHaveAttribute('aria-disabled', 'true');
    await user.click(trigger());
    await user.keyboard('{ArrowDown}');
    expect(item('kale')).not.toHaveAttribute('data-highlighted');
  });
});

describe('Select Content props reach the headless layer', () => {
  it('writes maxHeight as the content max-height variable and keeps the content mounted while closed', () => {
    render(
      <Select.Root>
        <Select.Trigger aria-label="x" />
        <Select.Content data-testid="content" maxHeight="14rem">
          <Select.Viewport />
        </Select.Content>
      </Select.Root>,
    );
    expect(content()).toHaveAttribute('hidden');
    expect(content()).toHaveAttribute('data-state', 'closed');
    expect(content().style.getPropertyValue('--panux-select-content-max-height')).toBe('14rem');
  });

  it('puts the list in a portal, in the nearest theme element when there is one', () => {
    render(
      <div className="panux-ui-theme" data-testid="theme">
        <Full />
      </div>,
    );
    expect(screen.getByTestId('theme').contains(content())).toBe(true);
    expect(content().parentElement).toBe(screen.getByTestId('theme'));
  });

  it('closes on a press outside and on Escape, both without changing the value', () => {
    render(<Full defaultValue="apple" defaultOpen />);
    expect(isOpen()).toBe(true);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    fireEvent.click(document.body);
    expect(isOpen()).toBe(false);
    expect(screen.getByTestId('value')).toHaveTextContent('Apple');
  });
});
