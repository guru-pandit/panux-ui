import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { CheckboxControl, CheckboxGroup, CheckboxInput, CheckboxRoot } from './Checkbox';
import { tick } from './toggleTestUtils';

// Its own file: warnOnce keeps one process-wide set, and the "same value" case is asserted in Checkbox.dupvalue.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Checkbox.Group:duplicate-value, items without a value', () => {
  it('warns once when two items have no value (both are "on")', async () => {
    render(
      <CheckboxGroup aria-label="missing">
        <CheckboxRoot>
          <CheckboxInput />
          <CheckboxControl />
        </CheckboxRoot>
        <CheckboxRoot>
          <CheckboxInput />
          <CheckboxControl />
        </CheckboxRoot>
      </CheckboxGroup>,
    );
    await tick(10);
    const found = warn.mock.calls
      .map((call) => String(call[0]))
      .filter((m) => m.includes('same value'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"on"');
  });
});
