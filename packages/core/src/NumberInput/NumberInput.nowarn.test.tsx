import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { NumberInputFixture } from './numberInputTestUtils';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('NumberInput stays silent for valid props', () => {
  it('a plain mount, a step below 1, a min equal to max, a controlled null and a fine step', () => {
    render(
      <>
        <NumberInputFixture />
        <NumberInputFixture step={0.001} defaultValue={0.123} />
        <NumberInputFixture min={5} max={5} defaultValue={5} />
        <NumberInputFixture value={null} onValueChange={() => {}} />
        <NumberInputFixture min={0} max={10} step={2} largeStep={5} />
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('an ignored invalid largeStep falls back without a warning of its own', () => {
    render(<NumberInputFixture largeStep={0} defaultValue={1} />);
    expect(warn).not.toHaveBeenCalled();
  });
});
