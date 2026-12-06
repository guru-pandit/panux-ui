import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot, type FieldValidator } from './Field';
import { removeAnnouncer, settle } from './fieldTestUtils';

beforeEach(() => {
  removeAnnouncer();
});

/** A plain native checkbox or radio registered through FieldControl: the non-adapter path, so the validator value comes from `readValue`. */
function Plain({
  type,
  validate,
  validateOn,
}: {
  type: 'checkbox' | 'radio';
  validate: FieldValidator;
  validateOn?: 'blur' | 'change' | 'submit';
}) {
  return (
    <FieldRoot validate={validate} validateOn={validateOn}>
      <FieldLabel>Agree</FieldLabel>
      <FieldError data-testid="error" />
      <FieldControl type={type} name="agree" value="yes" />
    </FieldRoot>
  );
}

describe.each(['checkbox', 'radio'] as const)('a plain native %s through FieldControl', (type) => {
  it('hands the validator el.value when checked and the empty string when not', async () => {
    const user = userEvent.setup();
    const validate = vi.fn<FieldValidator>(() => null);
    render(<Plain type={type} validate={validate} validateOn="change" />);
    const control = screen.getByRole(type) as HTMLInputElement;
    await user.click(control);
    await settle();
    expect(control.checked).toBe(true);
    expect(validate.mock.calls.at(-1)![0]).toBe('yes');
    if (type === 'checkbox') {
      await user.click(control);
      await settle();
      expect(control.checked).toBe(false);
      expect(validate.mock.calls.at(-1)![0]).toBe('');
    } else {
      expect(validate.mock.calls.every(([value]) => value === 'yes')).toBe(true);
    }
  });

  it('commits a change under validateOn=blur, without any blur', async () => {
    const user = userEvent.setup();
    const validate = vi.fn<FieldValidator>((value) => (value === '' ? 'Required' : null));
    render(<Plain type={type} validate={validate} validateOn="blur" />);
    const control = screen.getByRole(type) as HTMLInputElement;
    expect(validate).not.toHaveBeenCalled();
    await user.click(control);
    await settle();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(validate.mock.calls[0]![0]).toBe('yes');
    if (type === 'checkbox') {
      await user.click(control);
      await settle();
      expect(validate).toHaveBeenCalledTimes(2);
      expect(validate.mock.calls[1]![0]).toBe('');
      expect(screen.getByTestId('error')).toHaveTextContent('Required');
    }
  });
});
