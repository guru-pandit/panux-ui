import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot } from './Field';

// warnOnce keeps one process-wide set, so each key is asserted exactly once in this file.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));
const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

describe('Field development warnings', () => {
  // The two own-state tests come first on purpose: warnOnce is process-wide, so the silent one only means something before the other warns.
  it('FieldControl:own-state stays silent when the Field carries the state, and outside a Field', () => {
    render(
      <>
        <FieldRoot required disabled readOnly>
          <FieldLabel>Two</FieldLabel>
          <FieldControl required disabled readOnly />
        </FieldRoot>
        <FieldControl aria-label="alone" required disabled readOnly />
      </>,
    );
    expect(messages().filter((m) => m.includes('not on its Field.Root'))).toHaveLength(0);
  });

  it('FieldControl:own-state names the prop set on the control but not on the Field, once each', () => {
    const { rerender } = render(
      <FieldRoot>
        <FieldLabel>One</FieldLabel>
        <FieldControl required disabled readOnly />
      </FieldRoot>,
    );
    const own = () => messages().filter((m) => m.includes('not on its Field.Root'));
    expect(own()).toHaveLength(3);
    for (const prop of ['required', 'disabled', 'readOnly']) {
      expect(own().filter((m) => m.includes(`\`${prop}\` is set`))).toHaveLength(1);
    }
    rerender(
      <FieldRoot>
        <FieldLabel>One</FieldLabel>
        <FieldControl required disabled readOnly />
      </FieldRoot>,
    );
    expect(own()).toHaveLength(3);
  });

  it('Field:multiple-controls warns when a second control registers', () => {
    render(
      <FieldRoot>
        <FieldLabel>One</FieldLabel>
        <FieldControl />
        <FieldControl aria-label="two" />
      </FieldRoot>,
    );
    expect(messages().filter((m) => m.includes('more than one control'))).toHaveLength(1);
  });

  it('FieldControl:value-without-handler warns for a value with no handler and not read-only', () => {
    render(<FieldControl aria-label="v" value="x" />);
    expect(messages().filter((m) => m.includes('`value` but no'))).toHaveLength(1);
  });

  it('FieldControl:no-name warns after mount for a control with only a placeholder', async () => {
    render(<FieldControl placeholder="Search" />);
    expect(messages().filter((m) => m.includes('no accessible name'))).toHaveLength(0);
    await tick();
    expect(messages().filter((m) => m.includes('no accessible name'))).toHaveLength(1);
  });

  it('Field:invalid-no-message warns once and sets no custom validity when nothing resolves', async () => {
    render(
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <FieldError />
        <FieldControl required />
      </FieldRoot>,
    );
    const input = screen.getByRole('textbox') as HTMLInputElement;
    // jsdom always supplies a native message; a real browser can give none, so simulate it.
    Object.defineProperty(input, 'validationMessage', { configurable: true, get: () => '' });
    fireEvent.blur(input);
    await tick();
    expect(messages().filter((m) => m.includes('no message to show'))).toHaveLength(1);
    expect(input.validity.customError).toBe(false);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('Field:validate-threw warns once for a validator that throws', async () => {
    render(
      <FieldRoot
        validate={() => {
          throw new Error('boom');
        }}
      >
        <FieldLabel>Email</FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    fireEvent.blur(screen.getByRole('textbox'));
    await tick();
    expect(messages().filter((m) => m.includes('validator threw or rejected'))).toHaveLength(1);
  });
});
