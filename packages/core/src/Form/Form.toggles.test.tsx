import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import {
  CheckboxFixture,
  CheckboxGroupFixture,
  politeRegion,
  RadioFixture,
  removeAnnouncer,
  settle,
  SwitchFixture,
  tick,
} from '../Checkbox/toggleTestUtils';
import { FormRoot } from './Form';

/**
 * One Form holding every toggle kind next to a plain native control: the
 * integration edges a per-component test cannot see (focus order across kinds,
 * one announcement for several invalid fields, the errors map keyed by each
 * toggle's own name, a reset that reaches all of them).
 */
function Everything({
  errors,
  onAction = () => {},
  invalidLabel = 'Fix the form',
  validateEach,
}: {
  errors?: Record<string, string>;
  onAction?: (data: FormData) => void;
  invalidLabel?: string;
  validateEach?: boolean;
}): ReactNode {
  const needs = (message: string) =>
    validateEach ? (value: string) => (value === '' ? message : null) : undefined;
  return (
    <FormRoot onAction={onAction} errors={errors} invalidLabel={invalidLabel} resetAfter={0}>
      <FieldRoot data-testid="f-terms" validate={needs('terms needed')}>
        <FieldLabel>Terms</FieldLabel>
        <FieldError data-testid="e-terms" />
        <CheckboxFixture withLabel={false} name="terms" value="yes" />
      </FieldRoot>
      <FieldRoot data-testid="f-toppings" validate={needs('toppings needed')}>
        <FieldLabel>Toppings</FieldLabel>
        <FieldError data-testid="e-toppings" />
        <CheckboxGroupFixture name="toppings" />
      </FieldRoot>
      <FieldRoot data-testid="f-size" validate={needs('size needed')}>
        <FieldLabel>Size</FieldLabel>
        <FieldError data-testid="e-size" />
        <RadioFixture name="size" />
      </FieldRoot>
      <FieldRoot data-testid="f-wifi" validate={needs('wifi needed')}>
        <FieldLabel>Wi-Fi</FieldLabel>
        <FieldError data-testid="e-wifi" />
        <SwitchFixture withLabel={false} name="wifi" />
      </FieldRoot>
      <button type="submit">Send</button>
      <button type="reset">Reset</button>
    </FormRoot>
  );
}

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Form with every toggle (%s)', (_label, wrap) => {
  it('submit with every toggle invalid: onAction is blocked, the first in document order is focused, the label is announced once', async () => {
    removeAnnouncer();
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(wrap(<Everything validateEach onAction={onAction} />));
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getAllByTestId('input')[0]).toHaveFocus();
    for (const id of ['terms', 'toppings', 'size', 'wifi']) {
      expect(screen.getByTestId(`e-${id}`)).toHaveTextContent(`${id} needed`);
      expect(screen.getByTestId(`f-${id}`)).toHaveAttribute('data-invalid');
    }
    await tick(120);
    expect(politeRegion()?.textContent?.match(/Fix the form/g) ?? []).toHaveLength(1);
  });

  it('with only the later toggles invalid, focus lands on the first invalid one (the group, before the radio and the switch)', async () => {
    removeAnnouncer();
    const user = userEvent.setup();
    render(wrap(<Everything validateEach />));
    // Satisfy the single checkbox only.
    await user.click(screen.getAllByTestId('input')[0]!);
    await user.click(screen.getByText('Send'));
    await settle();
    const firstOfGroup = screen.getAllByTestId('input-a')[0]!;
    expect(firstOfGroup).toHaveFocus();
  });

  it('the errors map reaches each toggle by its own name and no other', async () => {
    render(
      wrap(
        <Everything
          errors={{
            terms: 'T!',
            toppings: 'P!',
            size: 'S!',
            wifi: 'W!',
            a: 'item name',
            yes: 'value',
          }}
        />,
      ),
    );
    await settle();
    expect(screen.getByTestId('e-terms')).toHaveTextContent('T!');
    expect(screen.getByTestId('e-toppings')).toHaveTextContent('P!');
    expect(screen.getByTestId('e-size')).toHaveTextContent('S!');
    expect(screen.getByTestId('e-wifi')).toHaveTextContent('W!');
  });

  it('a valid submit posts every toggle under its own name', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(wrap(<Everything onAction={onAction} validateEach />));
    await user.click(screen.getAllByTestId('input')[0]!);
    await user.click(screen.getAllByTestId('input-a')[0]!);
    await user.click(screen.getAllByTestId('input-b')[1]!);
    await user.click(screen.getAllByTestId('input')[1]!);
    await user.click(screen.getByText('Send'));
    await settle();
    expect(onAction).toHaveBeenCalledTimes(1);
    const data = onAction.mock.calls[0]![0] as FormData;
    expect(data.get('terms')).toBe('yes');
    expect(data.getAll('toppings')).toEqual(['a']);
    expect(data.get('size')).toBe('b');
    expect(data.get('wifi')).toBe('on');
  });

  it('a reset clears every toggle and every shown message', async () => {
    const user = userEvent.setup();
    render(wrap(<Everything validateEach />));
    await user.click(screen.getByText('Send'));
    await settle();
    expect(screen.getByTestId('f-size')).toHaveAttribute('data-invalid');
    await user.click(screen.getByText('Reset'));
    await settle();
    for (const id of ['terms', 'toppings', 'size', 'wifi']) {
      expect(screen.getByTestId(`f-${id}`)).not.toHaveAttribute('data-invalid');
    }
  });
});
