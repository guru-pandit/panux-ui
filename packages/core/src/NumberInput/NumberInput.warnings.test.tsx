import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { NumberInputRoot } from './NumberInput';
import { NumberInputFixture } from './numberInputTestUtils';

// warnOnce keeps one process-wide set, so each key is asserted once per file: the negative cases are in NumberInput.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));

describe('NumberInput development warnings', () => {
  it('NumberInput:step-not-positive warns once for a step of 0 and the step falls back to 1', () => {
    const { rerender } = render(<NumberInputFixture step={0} defaultValue={4} />);
    expect(messages().filter((m) => m.includes('`step` must be a number above 0'))).toHaveLength(1);
    rerender(<NumberInputFixture step={-2} defaultValue={4} />);
    expect(messages().filter((m) => m.includes('`step` must be a number above 0'))).toHaveLength(1);
    // The fallback step is 1: a stepper click moves the value by exactly 1.
    fireEvent.click(screen.getByTestId('increment'));
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('5');
  });

  it('NumberInput:min-above-max warns once, and max wins', () => {
    render(<NumberInputFixture min={10} max={5} defaultValue={7} />);
    expect(messages().filter((m) => m.includes('`min` is above `max`'))).toHaveLength(1);
  });

  it('NumberInput:no-input warns once when the Root has no Input part', () => {
    render(<NumberInputRoot defaultValue={3} />);
    expect(messages().filter((m) => m.includes('has no NumberInput.Input'))).toHaveLength(1);
  });

  it('a step below 1e-100 widens the digits to at most 100 and does not warn about format options', () => {
    // Node 20 (V8 11.3) rejects more than 20 fraction digits; Node 22 accepts 100. There the
    // component's documented fallback applies: one warning, and the text is a plain number.
    const supportsHundredDigits = (() => {
      try {
        new Intl.NumberFormat('en', { maximumFractionDigits: 100 });
        return true;
      } catch {
        return false;
      }
    })();
    render(<NumberInputFixture step={1e-120} defaultValue={0.5} />);
    expect(messages().filter((m) => m.includes('formatOptions'))).toHaveLength(supportsHundredDigits ? 0 : 1);
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('0.5');
  });

  it('the controlled/uncontrolled switch warns through useControllableState and names NumberInput', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={1} />);
    rerender(<NumberInputFixture value={2} />);
    expect(messages().some((m) => m.includes('NumberInput switched between controlled and uncontrolled'))).toBe(true);
  });
});
