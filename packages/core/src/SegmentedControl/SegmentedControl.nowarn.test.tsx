import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { tick } from '../Checkbox/toggleTestUtils';
import { SegmentedFixture } from './segmentedControlTestUtils';
import { SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('SegmentedControl: no warning for correct use', () => {
  it('text items, an aria-label icon item, an aria-labelledby item and an img with alt stay silent', async () => {
    render(
      <>
        <span id="outside">Outside</span>
        <SegmentedFixture aria-label="g" name="n" />
        <SegmentedControlRoot aria-label="Align" name="m">
          <SegmentedControlItem value="l" aria-label="Left">
            <svg aria-hidden="true" />
          </SegmentedControlItem>
          <SegmentedControlItem value="c" aria-labelledby="outside">
            <svg aria-hidden="true" />
          </SegmentedControlItem>
          <SegmentedControlItem value="r">
            <img alt="Right" src="data:," />
          </SegmentedControlItem>
        </SegmentedControlRoot>
      </>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });
});
