import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { axeViolations, settle } from '../Checkbox/toggleTestUtils';
import { NumberInputFixture } from './numberInputTestUtils';

describe('NumberInput: zero axe violations in every documented state', () => {
  it.each([
    ['empty', <NumberInputFixture key="e" />],
    ['with a value', <NumberInputFixture key="v" defaultValue={12} />],
    ['with min, max and a value', <NumberInputFixture key="m" defaultValue={3} min={0} max={10} />],
    ['at the maximum (increment disabled)', <NumberInputFixture key="x" defaultValue={10} max={10} />],
    ['at the minimum (decrement disabled)', <NumberInputFixture key="n" defaultValue={0} min={0} />],
    ['disabled', <NumberInputFixture key="d" disabled defaultValue={3} />],
    ['read-only', <NumberInputFixture key="r" readOnly defaultValue={3} />],
    ['required', <NumberInputFixture key="q" required />],
    ['invalid', <NumberInputFixture key="i" invalid defaultValue={3} />],
    ['percent format', <NumberInputFixture key="p" defaultValue={0.5} step={0.01} formatOptions={{ style: 'percent' }} />],
    ['de-DE locale', <NumberInputFixture key="l" defaultValue={1234.5} step={0.1} locale="de-DE" />],
    ['with a name (hidden input)', <NumberInputFixture key="h" name="qty" defaultValue={3} />],
    ['labelled steppers', <NumberInputFixture key="s" labelSteppers defaultValue={3} />],
    ['without steppers', <NumberInputFixture key="w" withSteppers={false} />],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('inside a Field with a label, a description and an error', async () => {
    const { container } = render(
      <FieldRoot required validate={() => 'Too many'} validateOn="change">
        <FieldLabel>Quantity</FieldLabel>
        <FieldDescription>How many</FieldDescription>
        <FieldError />
        <NumberInputFixture withName={false} name="qty" />
      </FieldRoot>,
    );
    act(() => screen.getByRole('spinbutton').focus());
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } });
    act(() => screen.getByRole('spinbutton').blur());
    await settle();
    expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-invalid', 'true');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('while an edit is in progress (typed text, not yet committed)', async () => {
    const { container } = render(<NumberInputFixture defaultValue={3} />);
    act(() => screen.getByRole('spinbutton').focus());
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '45' } });
    expect(await axeViolations(container)).toEqual([]);
  });

  it('the harness is not blind: an unnamed input is reported', async () => {
    const { container } = render(<NumberInputFixture withName={false} />);
    expect((await axeViolations(container)).join()).toMatch(/label/);
  });

  it('the steppers keep the input operable when they are aria-hidden (no aria-hidden-focus violation)', async () => {
    const { container } = render(<NumberInputFixture defaultValue={1} />);
    expect(screen.getByTestId('increment')).toHaveAttribute('aria-hidden', 'true');
    expect(await axeViolations(container)).toEqual([]);
  });
});
