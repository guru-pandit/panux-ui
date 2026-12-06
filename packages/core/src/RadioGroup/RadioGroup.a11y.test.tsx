import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { axeViolations, RadioFixture, settle } from '../Checkbox/toggleTestUtils';
import { RadioGroup, RadioInput, RadioItem } from './RadioGroup';

describe('RadioGroup: zero axe violations in every documented state', () => {
  it.each([
    ['none selected', <RadioFixture key="n" aria-label="Size" name="s" />],
    ['one selected', <RadioFixture key="o" aria-label="Size" name="s" defaultValue="b" />],
    ['disabled group', <RadioFixture key="d" aria-label="Size" name="s" disabled />],
    [
      'one disabled item',
      <RadioFixture key="di" aria-label="Size" name="s" disabledItems={['b']} />,
    ],
    [
      'read-only (aria-readonly on the group)',
      <RadioFixture key="r" aria-label="Size" name="s" readOnly defaultValue="a" />,
    ],
    ['required', <RadioFixture key="q" aria-label="Size" name="s" required />],
    [
      'invalid (aria-invalid on the group)',
      <RadioFixture key="v" aria-label="Size" name="s" invalid />,
    ],
    ['horizontal', <RadioFixture key="h" aria-label="Size" name="s" orientation="horizontal" />],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('named by a Field label, described by its description, with a validator error', async () => {
    const { container } = render(
      <FieldRoot validate={() => 'Pick another'}>
        <FieldLabel>Size</FieldLabel>
        <FieldDescription>Choose</FieldDescription>
        <FieldError />
        <RadioFixture name="s" />
      </FieldRoot>,
    );
    await userEvent.setup().click(screen.getByTestId('input-a'));
    await settle();
    expect(screen.getByRole('radiogroup', { name: 'Size' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it('the harness is not blind: a radio with no label is reported', async () => {
    const { container } = render(
      <RadioGroup aria-label="g" name="n">
        <RadioItem value="a">
          <RadioInput />
        </RadioItem>
      </RadioGroup>,
    );
    expect((await axeViolations(container)).join()).toMatch(/label/);
  });
});
