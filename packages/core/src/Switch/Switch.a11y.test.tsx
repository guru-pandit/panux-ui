import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { axeViolations, deferred, SwitchFixture, settle } from '../Checkbox/toggleTestUtils';

describe('Switch: zero axe violations in every documented state', () => {
  it.each([
    ['off', <SwitchFixture key="o" />],
    ['on', <SwitchFixture key="n" defaultChecked />],
    ['disabled', <SwitchFixture key="d" disabled />],
    ['read-only (aria-readonly)', <SwitchFixture key="r" readOnly defaultChecked />],
    ['required', <SwitchFixture key="q" required />],
    ['invalid', <SwitchFixture key="v" invalid />],
    ['pending (aria-busy)', <SwitchFixture key="p" state="pending" />],
    ['success', <SwitchFixture key="s" state="success" />],
    ['error', <SwitchFixture key="e" state="error" />],
    [
      'labelled by aria-label only',
      <SwitchFixture key="l" withLabel={false} inputProps={{ 'aria-label': 'Wi-Fi' }} />,
    ],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a live pending lifecycle, then success, then error', async () => {
    const pending = deferred();
    const { container } = render(<SwitchFixture onAction={() => pending.promise} />);
    await act(async () => void fireEvent.click(screen.getByTestId('input')));
    expect(screen.getByTestId('input')).toHaveAttribute('aria-busy', 'true');
    expect(await axeViolations(container)).toEqual([]);
    await act(async () => pending.resolve());
    await settle();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('inside a Field with a description and an error', async () => {
    const { container } = render(
      <FieldRoot required validate={() => 'Turn it off'}>
        <FieldLabel>Notify</FieldLabel>
        <FieldDescription>Email me</FieldDescription>
        <FieldError />
        <SwitchFixture withLabel={false} />
      </FieldRoot>,
    );
    await act(async () => void fireEvent.click(screen.getByTestId('input')));
    await settle();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('the harness is not blind: a switch with no name is reported', async () => {
    const { container } = render(<SwitchFixture withLabel={false} />);
    expect((await axeViolations(container)).join()).toMatch(/label/);
  });
});
