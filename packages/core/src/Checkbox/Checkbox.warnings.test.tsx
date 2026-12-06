import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { CheckboxControl, CheckboxInput, CheckboxLabel, CheckboxRoot } from './Checkbox';
import { tick } from './toggleTestUtils';

// warnOnce keeps one process-wide set, so each key is asserted once per file: the negative cases live in Checkbox.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));

describe('Toggle:two-labels', () => {
  it('warns once when the input has both a Checkbox.Label and a Field.Label', async () => {
    render(
      <FieldRoot>
        <FieldLabel>Field label</FieldLabel>
        <CheckboxRoot>
          <CheckboxInput />
          <CheckboxControl />
          <CheckboxLabel>Part label</CheckboxLabel>
        </CheckboxRoot>
      </FieldRoot>,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes('more than one label'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('Label part');
    expect(found[0]).toContain('Field.Label');
  });
});
