import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { SwitchFixture, tick } from '../Checkbox/toggleTestUtils';

// warnOnce keeps one process-wide set, so each key is asserted once per file: the negative case follows in Switch.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Toggle:two-labels for a switch', () => {
  it('warns once when the switch has both a Switch.Label and a Field.Label', async () => {
    render(
      <FieldRoot>
        <FieldLabel>Field label</FieldLabel>
        <SwitchFixture label="Part label" />
      </FieldRoot>,
    );
    await tick(20);
    const found = warn.mock.calls
      .map((call) => String(call[0]))
      .filter((m) => m.includes('more than one label'));
    expect(found).toHaveLength(1);
  });
});
