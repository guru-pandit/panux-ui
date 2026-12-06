import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { RadioFixture, tick } from '../Checkbox/toggleTestUtils';
import { RadioControl, RadioGroup, RadioInput, RadioItem, RadioLabel } from './RadioGroup';

// warnOnce keeps one process-wide set, so each key is asserted once per file: the negative cases live in RadioGroup.nowarn.test.tsx.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => warn.mock.calls.map((call) => String(call[0]));

describe('RadioGroup:no-name', () => {
  it('warns once, naming the fix, for a group without a name inside a form', async () => {
    render(
      <form>
        <RadioFixture aria-label="g" />
        <RadioFixture aria-label="second" />
      </form>,
    );
    await tick(20);
    const found = messages().filter((message) => message.includes('has no `name`'));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('Pass `name`');
  });
});

describe('Toggle:two-labels for a radio', () => {
  it('warns when one radio has two Label parts (a group is named through aria-labelledby, so its Field.Label never labels a radio)', async () => {
    render(
      <RadioGroup aria-label="g" name="n">
        <RadioItem value="a">
          <RadioInput />
          <RadioControl />
          <RadioLabel>First</RadioLabel>
          <RadioLabel>Second</RadioLabel>
        </RadioItem>
      </RadioGroup>,
    );
    await tick(20);
    expect(messages().filter((message) => message.includes('more than one label'))).toHaveLength(1);
  });
});
