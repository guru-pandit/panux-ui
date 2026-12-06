import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { CheckboxControl, CheckboxGroup, CheckboxInput, CheckboxRoot } from './Checkbox';
import { CheckboxGroupFixture, tick } from './toggleTestUtils';

// warnOnce keeps one process-wide set: the positive case is the only test of this file that renders a duplicate, and the silent case renders first.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const found = () =>
  warn.mock.calls.map((call) => String(call[0])).filter((m) => m.includes('same value'));

describe('Checkbox.Group:duplicate-value', () => {
  it('stays silent for distinct values', async () => {
    render(<CheckboxGroupFixture />);
    await tick(10);
    expect(found()).toHaveLength(0);
  });

  it('warns once when two items have the same value', async () => {
    render(
      <>
        <CheckboxGroup aria-label="dup">
          <CheckboxRoot value="x">
            <CheckboxInput />
            <CheckboxControl />
          </CheckboxRoot>
          <CheckboxRoot value="x">
            <CheckboxInput />
            <CheckboxControl />
          </CheckboxRoot>
        </CheckboxGroup>
      </>,
    );
    await tick(10);
    expect(found()).toHaveLength(1);
    expect(found()[0]).toContain('Checkbox.Root');
  });
});
