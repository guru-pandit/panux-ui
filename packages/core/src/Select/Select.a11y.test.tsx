import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { configureAxe } from 'jest-axe';
import { settle } from '../Checkbox/toggleTestUtils';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { SelectGroup, SelectItem, SelectItemText, SelectLabel, SelectSeparator } from './Select';
import { flush, SelectFixture, trigger } from './selectTestUtils';

// Same as the other entries' axe helper (color-contrast is not computable in jsdom), plus `region`: it is a page-level
// rule (landmarks), and a whole-document run of a component fixture has no page around it.
async function axeViolations(container: Element): Promise<string[]> {
  const axe = configureAxe({ rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  const results = await axe(container);
  return results.violations.map((violation) => `${violation.id} (${violation.nodes.length})`);
}

// The list is portaled to the body, so every open state is checked on the whole document, not just the render container.
const whole = () => document.body;

describe('Select: zero axe violations in every documented state', () => {
  it.each([
    ['closed, empty', <SelectFixture key="e" />],
    ['closed with a value', <SelectFixture key="v" defaultValue="banana" />],
    ['closed with a name (hidden select)', <SelectFixture key="n" name="fruit" defaultValue="date" />],
    ['disabled', <SelectFixture key="d" disabled defaultValue="apple" />],
    ['read-only', <SelectFixture key="r" readOnly defaultValue="apple" />],
    ['required', <SelectFixture key="q" required />],
    ['invalid', <SelectFixture key="i" invalid defaultValue="apple" />],
    ['sizes and look hook', <SelectFixture key="l" triggerProps={{ 'data-panux-control': 'select outline md accent radius-md' } as object} />],
  ])('%s', async (_name, element) => {
    render(element);
    await flush();
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('open, with the first item highlighted', async () => {
    render(<SelectFixture defaultOpen />);
    await flush();
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('open at document level after a keyboard open and a move', async () => {
    const user = userEvent.setup();
    render(<SelectFixture />);
    trigger().focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('open with a selected item, and with disabled items', async () => {
    render(<SelectFixture defaultOpen defaultValue="banana" />);
    await flush();
    expect(document.querySelector('[role="option"][aria-disabled="true"]')).not.toBeNull();
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('open, grouped with labels, a separator and a disabled group', async () => {
    render(
      <SelectFixture
        defaultOpen
        itemsNode={
          <>
            <SelectGroup>
              <SelectLabel>Fruit</SelectLabel>
              <SelectItem value="apple" data-testid="item-apple">
                <SelectItemText>Apple</SelectItemText>
              </SelectItem>
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup disabled>
              <SelectLabel>Vegetables</SelectLabel>
              <SelectItem value="kale" data-testid="item-kale">
                <SelectItemText>Kale</SelectItemText>
              </SelectItem>
            </SelectGroup>
          </>
        }
      />,
    );
    await flush();
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('inside a Field with a label, a description and an error, open and closed', async () => {
    const { container } = render(
      <FieldRoot required validate={() => 'Pick another'} validateOn="change">
        <FieldLabel>Fruit</FieldLabel>
        <FieldDescription>Pick one</FieldDescription>
        <FieldError />
        <SelectFixture withName={false} name="fruit" />
      </FieldRoot>,
    );
    await settle();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(trigger());
    await flush();
    expect(await axeViolations(whole())).toEqual([]);
    fireEvent.click(document.querySelector('[data-testid="item-banana"]')!);
    await settle();
    expect(container.querySelector('[data-invalid]')).not.toBeNull();
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('with an aria-label and no Field', async () => {
    render(<SelectFixture triggerProps={{ 'aria-label': 'Choose a fruit' }} />);
    await flush();
    expect(await axeViolations(whole())).toEqual([]);
  });

  it('the trigger has an accessible name and the combobox role is exposed', () => {
    render(<SelectFixture />);
    expect(trigger()).toHaveAccessibleName('Fruit');
  });

  it('the guard bites: a trigger with no name is reported', async () => {
    render(<SelectFixture withName={false} />);
    await flush();
    const found = await axeViolations(whole());
    expect(found.some((entry) => /name/.test(entry))).toBe(true);
  });
});
