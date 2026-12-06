import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { RadioControl, RadioGroup, RadioInput, RadioItem } from './RadioGroup';
import { RadioFixture, tick } from '../Checkbox/toggleTestUtils';

// warnOnce keeps one process-wide set: the silent case renders first, the duplicate once.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const found = () =>
  warn.mock.calls.map((call) => String(call[0])).filter((m) => m.includes('same value'));

describe('RadioGroup:duplicate-value', () => {
  it('stays silent for distinct values', async () => {
    render(<RadioFixture name="r" />);
    await tick(10);
    expect(found()).toHaveLength(0);
  });

  it('warns once when two items share a value', async () => {
    render(
      <RadioGroup name="r" aria-label="dup">
        {['one', 'one'].map((value, index) => (
          <RadioItem key={index} value={value}>
            <RadioInput />
            <RadioControl />
          </RadioItem>
        ))}
      </RadioGroup>,
    );
    await tick(10);
    expect(found()).toHaveLength(1);
    expect(found()[0]).toContain('RadioItem');
  });
});
