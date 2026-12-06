import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { RadioFixture, tick } from '../Checkbox/toggleTestUtils';

// Separate from the positive file: warnOnce is process-wide, so a silent case only means something before the warning has fired in that process.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const warned = () =>
  warn.mock.calls.map((call) => String(call[0])).filter((m) => m.includes('has no `name`'));

describe('RadioGroup:no-name stays silent', () => {
  it('for a named group inside a form, and a nameless group outside any form', async () => {
    render(
      <>
        <form>
          <RadioFixture aria-label="named" name="size" />
        </form>
        <RadioFixture aria-label="loose" />
      </>,
    );
    await tick(20);
    expect(warned()).toHaveLength(0);
  });
});
