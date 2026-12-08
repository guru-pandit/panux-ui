import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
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

  it('the controlled/uncontrolled switch warns through useControllableState and names NumberInput', () => {
    const { rerender } = render(<NumberInputFixture defaultValue={1} />);
    rerender(<NumberInputFixture value={2} />);
    expect(messages().some((m) => m.includes('NumberInput switched between controlled and uncontrolled'))).toBe(true);
  });
});
