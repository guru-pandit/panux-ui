import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetLegend,
  FieldsetRoot,
} from '../Field/Field';
import { axeViolations, CheckboxFixture, CheckboxGroupFixture, settle } from './toggleTestUtils';

describe('Checkbox: zero axe violations in every documented state', () => {
  it.each([
    ['unchecked', <CheckboxFixture key="u" />],
    ['checked', <CheckboxFixture key="c" defaultChecked />],
    [
      'indeterminate',
      <CheckboxFixture key="i" checked="indeterminate" onCheckedChange={() => {}} />,
    ],
    ['disabled', <CheckboxFixture key="d" disabled />],
    ['disabled and checked', <CheckboxFixture key="dc" disabled defaultChecked />],
    ['read-only (aria-readonly)', <CheckboxFixture key="r" readOnly defaultChecked />],
    ['required', <CheckboxFixture key="q" required />],
    ['invalid', <CheckboxFixture key="v" invalid />],
    [
      'labelled by aria-label only',
      <CheckboxFixture key="l" withLabel={false} inputProps={{ 'aria-label': 'Accept' }} />,
    ],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('inside a Field with a description and an error, with a Field.Label and no part label', async () => {
    const { container } = render(
      <FieldRoot required validate={() => 'Accept the terms'}>
        <FieldLabel>Terms</FieldLabel>
        <FieldDescription>Read them</FieldDescription>
        <FieldError />
        <CheckboxFixture withLabel={false} />
      </FieldRoot>,
    );
    await userEvent.setup().click(screen.getByTestId('input'));
    await settle();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('inside a disabled Fieldset and its exempt legend', async () => {
    const { container } = render(
      <FieldsetRoot disabled>
        <FieldsetLegend>
          <CheckboxFixture label="In legend" />
        </FieldsetLegend>
        <CheckboxFixture label="In body" />
      </FieldsetRoot>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  describe('Checkbox.Group', () => {
    it('named by aria-label', async () => {
      const { container } = render(
        <CheckboxGroupFixture aria-label="Toppings" defaultValue={['b']} />,
      );
      expect(await axeViolations(container)).toEqual([]);
    });

    it('named by a Field label, described by its description, with a validator error', async () => {
      const { container } = render(
        <FieldRoot validate={() => 'Pick two'}>
          <FieldLabel>Toppings</FieldLabel>
          <FieldDescription>Choose</FieldDescription>
          <FieldError />
          <CheckboxGroupFixture name="t" />
        </FieldRoot>,
      );
      await userEvent.setup().click(screen.getByTestId('input-a'));
      await settle();
      expect(screen.getByRole('group', { name: 'Toppings' })).toHaveAttribute('data-invalid');
      expect(await axeViolations(container)).toEqual([]);
    });

    it('disabled, read-only and horizontal', async () => {
      const { container } = render(
        <>
          <CheckboxGroupFixture aria-label="Disabled" disabled />
          <CheckboxGroupFixture aria-label="Read only" readOnly defaultValue={['a']} />
          <CheckboxGroupFixture aria-label="Horizontal" orientation="horizontal" />
        </>,
      );
      expect(await axeViolations(container)).toEqual([]);
    });
  });

  it('the harness is not blind: an input with no name is reported', async () => {
    const { container } = render(<CheckboxFixture withLabel={false} />);
    expect((await axeViolations(container)).join()).toMatch(/label/);
  });

  it('the harness is not blind: aria-readonly on a radio role is reported (so the checkbox cases above prove aria-readonly is allowed there)', async () => {
    const { container } = render(<input type="radio" aria-label="x" aria-readonly="true" />);
    expect((await axeViolations(container)).join()).toMatch(/aria-allowed-attr/);
  });
});
