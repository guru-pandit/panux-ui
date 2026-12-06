import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { SwitchFixture, tick } from '../Checkbox/toggleTestUtils';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Toggle:two-labels stays silent for a switch', () => {
  it('with a Field.Label alone, a Switch.Label alone, and no warning of any kind from a plain mount', async () => {
    render(
      <>
        <FieldRoot>
          <FieldLabel>Only the field label</FieldLabel>
          <SwitchFixture withLabel={false} />
        </FieldRoot>
        <SwitchFixture label="Only the part label" />
      </>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });
});
