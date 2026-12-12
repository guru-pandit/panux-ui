import { FieldDescription, FieldError, FieldLabel, FieldRoot, FieldsetLegend, FieldsetRoot } from '@panux-ui/core/field';
import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureAxe } from 'jest-axe';
import type { ComponentProps, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Select, type SelectTriggerProps } from './Select';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under jest-axe,
 * and the page-level `region` rule has no page around a component fixture: both are switched off, as
 * in the core select a11y tests. These assertions prove each state renders with no structural
 * violation (names, roles, ARIA validity, label and description wiring). The contrast of the value,
 * the placeholder, the edge, the chevron, the highlighted row with its ring mark, the check and the
 * disabled states is gated numerically on the real resolved tokens in
 * `packages/tokens/src/primitives/colors.forms.test.ts`. The list is portaled, so every OPEN state is
 * checked on the whole document, not on the render container.
 */
async function violations(container: Element): Promise<string[]> {
  const axe = configureAxe({ rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  const results = await axe(container);
  return results.violations.map((violation) => `${violation.id} (${violation.nodes.length})`);
}
const whole = () => document.body;

const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

// Heavy axe matrices: the 5 s default can time out in a loaded forced gate (see NumberInput.a11y.test.tsx).
vi.setConfig({ testTimeout: 30_000 });

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

function Fruits({
  trigger,
  label = 'Fruit',
  ...root
}: ComponentProps<typeof Select.Root> & { trigger?: Omit<SelectTriggerProps, 'children'>; label?: string | null }) {
  return (
    <Select.Root {...root}>
      <Select.Trigger {...(label === null ? {} : { 'aria-label': label })} {...trigger}>
        <Select.Value placeholder="Pick a fruit" />
        <Select.Icon />
      </Select.Trigger>
      <Select.Content>
        <Select.Viewport>
          {['apple', 'banana', 'cherry', 'date'].map((value) => (
            <Select.Item key={value} value={value} disabled={value === 'cherry'}>
              <Select.ItemText>{value}</Select.ItemText>
              <Select.ItemIndicator />
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Root>
  );
}

const settleFrame = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));

describe('Select a11y: closed states', () => {
  it.each([
    ['empty, named by aria-label', <Fruits key="a" />],
    ['with a value and a name (hidden select)', <Fruits key="b" name="fruit" defaultValue="banana" />],
    ['disabled', <Fruits key="c" disabled defaultValue="apple" />],
    ['read-only', <Fruits key="d" readOnly defaultValue="apple" />],
    ['required', <Fruits key="e" required />],
    ['invalid', <Fruits key="f" invalid defaultValue="apple" />],
  ])('has zero axe violations: %s', async (_name, element) => {
    render(element);
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations: every variant, size, radius and scheme', async () => {
    render(
      <>
        {SIZES.map((size) => (
          <Fruits key={size} label={`Size ${size}`} trigger={{ size }} />
        ))}
        {SCHEMES.map((colorScheme) => (
          <Fruits key={colorScheme} label={`Scheme ${colorScheme}`} trigger={{ colorScheme, variant: 'subtle' }} />
        ))}
        <Fruits label="Radius none" trigger={{ radius: 'none' }} />
        <Fruits label="Radius full" trigger={{ radius: 'full' }} />
      </>,
    );
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });

  it.each(THEMES)('has zero axe violations in the %s theme, closed and open', async (theme) => {
    render(
      <Themed theme={theme}>
        <Fruits label="Themed" defaultValue="apple" defaultOpen />
        <Fruits label="Themed disabled" disabled />
      </Themed>,
    );
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });
});

describe('Select a11y: the open list (document level)', () => {
  it('has zero axe violations open by default, with the first row highlighted', async () => {
    render(<Fruits defaultOpen />);
    await settleFrame();
    expect(document.querySelector('[role="option"][data-highlighted]')).not.toBeNull();
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations after a keyboard open and a move, with a selected row and a disabled row', async () => {
    const user = userEvent.setup();
    render(<Fruits defaultValue="banana" />);
    document.querySelector<HTMLElement>('[role="combobox"]')!.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(document.querySelector('[role="option"][aria-disabled="true"]')).not.toBeNull();
    expect(document.querySelector('[role="option"][aria-selected="true"]')).not.toBeNull();
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations open with groups, labels, a separator and a disabled group', async () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger aria-label="Food">
          <Select.Value placeholder="Pick" />
          <Select.Icon />
        </Select.Trigger>
        <Select.Content>
          <Select.Viewport>
            <Select.Group>
              <Select.Label>Fruit</Select.Label>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Group>
            <Select.Separator />
            <Select.Group disabled>
              <Select.Label>Vegetables</Select.Label>
              <Select.Item value="kale">
                <Select.ItemText>Kale</Select.ItemText>
              </Select.Item>
            </Select.Group>
          </Select.Viewport>
        </Select.Content>
      </Select.Root>,
    );
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations open in a right-to-left context, and the list copies the direction', async () => {
    render(
      <div dir="rtl" lang="ar">
        <Fruits label="الفاكهة" defaultValue="banana" defaultOpen />
      </div>,
    );
    await settleFrame();
    expect(document.querySelector('[role="listbox"]')?.closest('[dir]')?.getAttribute('dir')).toBe('rtl');
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations open with a long list (the Viewport scrolls, the Content does not)', async () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger aria-label="Number">
          <Select.Value placeholder="Pick" />
          <Select.Icon />
        </Select.Trigger>
        <Select.Content>
          <Select.Viewport>
            {Array.from({ length: 60 }, (_, i) => (
              <Select.Item key={i} value={String(i)}>
                <Select.ItemText>Item {i}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Root>,
    );
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });
});

describe('Select a11y: Field, Fieldset and asChild', () => {
  it('has zero axe violations inside a Field: named by the label, described, with an error, closed and open', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldRoot required validate={() => 'Pick another'}>
        <FieldLabel>Fruit</FieldLabel>
        <FieldDescription>Pick one</FieldDescription>
        <FieldError />
        <Fruits label={null} name="fruit" />
      </FieldRoot>,
    );
    await settleFrame();
    expect(await violations(container)).toEqual([]);
    await user.click(document.querySelector('[role="combobox"]')!);
    expect(await violations(whole())).toEqual([]);
    await user.click(document.querySelector('[role="option"]')!);
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations inside a Fieldset, and a Field disabled', async () => {
    render(
      <>
        <FieldsetRoot>
          <FieldsetLegend>Order</FieldsetLegend>
          <Fruits label="Fruit" />
        </FieldsetRoot>
        <FieldRoot disabled>
          <FieldLabel>Disabled fruit</FieldLabel>
          <Fruits label={null} />
        </FieldRoot>
      </>,
    );
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });

  it('has zero axe violations with asChild on the parts, open', async () => {
    render(
      <Select.Root defaultOpen defaultValue="a">
        <Select.Trigger asChild>
          <button aria-label="As child">
            <Select.Value />
          </button>
        </Select.Trigger>
        <Select.Content asChild>
          <section>
            <Select.Viewport asChild>
              <div>
                <Select.Item value="a" asChild>
                  <div>
                    <Select.ItemText asChild>
                      <b>A</b>
                    </Select.ItemText>
                  </div>
                </Select.Item>
              </div>
            </Select.Viewport>
          </section>
        </Select.Content>
      </Select.Root>,
    );
    await settleFrame();
    expect(await violations(whole())).toEqual([]);
  });

  it('the guard bites: a trigger with no name is reported', async () => {
    render(<Fruits label={null} />);
    await settleFrame();
    expect((await violations(whole())).some((entry) => /name/.test(entry))).toBe(true);
  });
});
