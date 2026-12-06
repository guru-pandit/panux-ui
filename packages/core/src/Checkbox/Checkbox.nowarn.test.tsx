import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { CheckboxFixture, CheckboxGroupFixture, tick } from './toggleTestUtils';

// Separate from the positive file: warnOnce is process-wide, so a silent case only means something before the warning has fired in that process.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const warned = () =>
  warn.mock.calls.map((call) => String(call[0])).filter((m) => m.includes('more than one label'));

describe('Toggle:two-labels stays silent', () => {
  it('for a Field.Label alone, a Checkbox.Label alone and a labelled group', async () => {
    render(
      <>
        <FieldRoot>
          <FieldLabel>Only the field label</FieldLabel>
          <CheckboxFixture withLabel={false} />
        </FieldRoot>
        <CheckboxFixture label="Only the part label" />
        <FieldRoot>
          <FieldLabel>Group</FieldLabel>
          <CheckboxGroupFixture />
        </FieldRoot>
      </>,
    );
    await tick(20);
    expect(warned()).toHaveLength(0);
  });
});
