import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { settle } from '../Checkbox/toggleTestUtils';
import { FieldDescription, FieldError, FieldLabel, FieldRoot, type FieldValidator } from '../Field/Field';
import { inputOf, SegmentedFixture } from './segmentedControlTestUtils';

function SegmentedField({ validate, required }: { validate?: FieldValidator; required?: boolean }) {
  return (
    <FieldRoot validate={validate} required={required} data-testid="field">
      <FieldLabel data-testid="field-label">View</FieldLabel>
      <FieldDescription data-testid="description">Pick one</FieldDescription>
      <FieldError data-testid="error" />
      <SegmentedFixture name="view" />
    </FieldRoot>
  );
}

describe('SegmentedControl in a Field', () => {
  it('is named by the Field label through aria-labelledby, with no for on the label, and described', async () => {
    render(<SegmentedField />);
    await settle();
    const root = screen.getByRole('radiogroup', { name: 'View' });
    expect(root.getAttribute('aria-labelledby')).toBe(screen.getByTestId('field-label').id);
    expect(screen.getByTestId('field-label')).not.toHaveAttribute('for');
    expect(root.getAttribute('aria-describedby')).toBe(screen.getByTestId('description').id);
  });

  it('shows the Field error and marks the control invalid after a failing change', async () => {
    render(<SegmentedField validate={() => 'Pick another'} />);
    await settle();
    await userEvent.setup().click(screen.getByText('a'));
    await settle();
    const root = screen.getByRole('radiogroup');
    expect(root).toHaveAttribute('aria-invalid', 'true');
    expect(root).toHaveAttribute('data-invalid', '');
    expect(screen.getByTestId('error')).toHaveTextContent('Pick another');
    expect(root.getAttribute('aria-describedby')).toContain(screen.getByTestId('error').id);
  });

  it('hands the selected value to the validator (empty when none)', async () => {
    const seen: string[] = [];
    render(<SegmentedField validate={(value) => (seen.push(String(value)), undefined)} />);
    await settle();
    await userEvent.setup().click(screen.getByText('b'));
    await settle();
    expect(seen).toContain('b');
    expect(inputOf(screen.getByRole('radiogroup'), 'b').checked).toBe(true);
  });

  it('a required Field makes the radios required', async () => {
    render(<SegmentedField required />);
    await settle();
    expect(inputOf(screen.getByRole('radiogroup'), 'a')).toBeRequired();
  });
});
