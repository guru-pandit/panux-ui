import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axeViolations } from '../Checkbox/toggleTestUtils';
import { SegmentedFixture } from './segmentedControlTestUtils';
import { SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl';

describe('SegmentedControl: zero axe violations in every documented state', () => {
  it.each([
    ['default (none selected)', <SegmentedFixture key="d" aria-label="View" name="v" />],
    ['checked', <SegmentedFixture key="c" aria-label="View" name="v" defaultValue="b" />],
    ['disabled item', <SegmentedFixture key="di" aria-label="View" name="v" disabledItems={['b']} />],
    ['disabled control', <SegmentedFixture key="dc" aria-label="View" name="v" disabled />],
    ['invalid', <SegmentedFixture key="i" aria-label="View" name="v" invalid />],
    ['required', <SegmentedFixture key="q" aria-label="View" name="v" required />],
    ['read-only', <SegmentedFixture key="r" aria-label="View" name="v" readOnly defaultValue="a" />],
    ['vertical', <SegmentedFixture key="v" aria-label="View" name="v" orientation="vertical" />],
    [
      'icon-only with aria-label',
      <SegmentedControlRoot key="ic" aria-label="Align" name="align" defaultValue="l">
        <SegmentedControlItem value="l" aria-label="Left">
          <svg aria-hidden="true" width="16" height="16" />
        </SegmentedControlItem>
        <SegmentedControlItem value="r" aria-label="Right">
          <svg aria-hidden="true" width="16" height="16" />
        </SegmentedControlItem>
      </SegmentedControlRoot>,
    ],
  ])('%s', async (_name, element) => {
    const { container } = render(element);
    expect(await axeViolations(container)).toEqual([]);
  });
});
