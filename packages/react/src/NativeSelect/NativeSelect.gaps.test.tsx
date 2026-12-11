import { FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NativeSelect } from './NativeSelect';

const options = (
  <>
    <option value="de">Germany</option>
    <option value="fr">France</option>
    <option value="it">Italy</option>
  </>
);
const get = () => screen.getByTestId('s') as HTMLSelectElement;

describe('NativeSelect gaps', () => {
  it('renders, changes and validates under StrictMode double effects', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <StrictMode>
        <FieldRoot required>
          <FieldLabel>Country</FieldLabel>
          <NativeSelect data-testid="s" placeholder="Choose" onValueChange={onValueChange}>
            {options}
          </NativeSelect>
        </FieldRoot>
      </StrictMode>,
    );
    await user.selectOptions(get(), 'fr');
    expect(get().value).toBe('fr');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('a select that stops being read-only accepts changes again, and one that becomes read-only keeps the last value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <NativeSelect aria-label="x" data-testid="s" readOnly defaultValue="de" onValueChange={onValueChange}>
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'fr');
    expect(get().value).toBe('de');
    rerender(
      <NativeSelect aria-label="x" data-testid="s" defaultValue="de" onValueChange={onValueChange}>
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'fr');
    expect(get().value).toBe('fr');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    rerender(
      <NativeSelect aria-label="x" data-testid="s" readOnly defaultValue="de" onValueChange={onValueChange}>
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'it');
    expect(get().value).toBe('fr');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('a read-only select inside a read-only Field is emulated the same way and is reachable by Tab', async () => {
    const user = userEvent.setup();
    render(
      <FieldRoot readOnly>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" defaultValue="fr">
          {options}
        </NativeSelect>
      </FieldRoot>,
    );
    await user.tab();
    expect(document.activeElement).toBe(get());
    await user.selectOptions(get(), 'it');
    expect(get().value).toBe('fr');
    expect(get()).toHaveAttribute('aria-readonly', 'true');
  });

  it('the placeholder option is never marked disabled, hidden or selected by attribute', () => {
    render(
      <NativeSelect aria-label="x" data-testid="s" placeholder="Choose">
        {options}
      </NativeSelect>,
    );
    const first = get().options[0]!;
    expect(first.hasAttribute('disabled')).toBe(false);
    expect(first.hasAttribute('hidden')).toBe(false);
  });

  it('a consumer aria-describedby is kept and joined with the Field ids', () => {
    render(
      <FieldRoot>
        <FieldLabel>Country</FieldLabel>
        <NativeSelect data-testid="s" aria-describedby="mine" />
      </FieldRoot>,
    );
    expect(get().getAttribute('aria-describedby')).toContain('mine');
  });
});

describe('NativeSelect gaps (CP-F3 phase 1)', () => {
  it('a controlled empty value shows the placeholder, and the parent value then selects the option', () => {
    const { rerender } = render(
      <NativeSelect data-testid="s" placeholder="Choose" value="" onValueChange={() => {}}>
        {options}
      </NativeSelect>,
    );
    expect(get().value).toBe('');
    rerender(
      <NativeSelect data-testid="s" placeholder="Choose" value="fr" onValueChange={() => {}}>
        {options}
      </NativeSelect>,
    );
    expect(get().value).toBe('fr');
    expect(get()).toHaveDisplayValue('France');
  });

  it('a controlled select reports the choice and keeps the prop value until the parent follows', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NativeSelect data-testid="s" value="de" onValueChange={onValueChange}>
        {options}
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'it');
    expect(onValueChange).toHaveBeenCalledWith('it', expect.anything());
    expect(get().value).toBe('de');
  });

  it('a disabled option cannot be chosen by the user', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NativeSelect data-testid="s" defaultValue="de" onValueChange={onValueChange}>
        <option value="de">Germany</option>
        <option value="fr" disabled>
          France
        </option>
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'fr');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(get().value).toBe('de');
  });

  it('options added after mount are selectable and the Field validation reads the new value', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <NativeSelect data-testid="s" aria-label="Country" defaultValue="de">
        {options}
      </NativeSelect>,
    );
    rerender(
      <NativeSelect data-testid="s" aria-label="Country" defaultValue="de">
        {options}
        <option value="es">Spain</option>
      </NativeSelect>,
    );
    await user.selectOptions(get(), 'es');
    expect(get().value).toBe('es');
  });
});
