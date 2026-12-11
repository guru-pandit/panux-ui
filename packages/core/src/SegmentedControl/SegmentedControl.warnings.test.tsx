import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { tick } from '../Checkbox/toggleTestUtils';
import { SegmentedFixture } from './segmentedControlTestUtils';
import { SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl';

// warnOnce keeps one process-wide set, so each key is asserted once per file: the negative cases live in SegmentedControl.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));

describe('SegmentedControl:item-no-name', () => {
  it('warns once, naming the fix, for an icon item with no text and no aria-label', async () => {
    render(
      <SegmentedControlRoot aria-label="Align" name="a">
        <SegmentedControlItem value="l">
          <svg aria-hidden="true" />
        </SegmentedControlItem>
        <SegmentedControlItem value="r">
          <svg aria-hidden="true" />
        </SegmentedControlItem>
      </SegmentedControlRoot>,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes('no accessible name'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('aria-label');
  });
});

describe('inherited RadioGroup warnings', () => {
  it('RadioGroup:no-name fires for a SegmentedControl without a name inside a form', async () => {
    render(
      <form>
        <SegmentedFixture aria-label="g" />
      </form>,
    );
    await tick(20);
    expect(messages().filter((message) => message.includes('has no `name`'))).toHaveLength(1);
  });

  it('RadioGroup:duplicate-value fires for two items with one value', async () => {
    render(<SegmentedFixture aria-label="g" name="n" items={['a', 'a']} />);
    await tick(20);
    expect(messages().filter((message) => message.includes('same value'))).toHaveLength(1);
  });
});
