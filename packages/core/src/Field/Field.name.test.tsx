import { act, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldControl, FieldLabel, FieldRoot } from './Field';

// The no-name warning is once per process: this file holds only cases that must NOT warn, so a
// positive case elsewhere cannot make them vacuous (the positive case lives in Field.warnings.test.tsx).
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const tick = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
const warned = () => warn.mock.calls.some((call) => String(call[0]).includes('no accessible name'));

describe('FieldControl:no-name stays quiet for a named control', () => {
  it('a Field.Label names it', async () => {
    render(
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    await tick();
    expect(warned()).toBe(false);
  });

  it('a consumer id with a Field.Label names it (the label for follows after registration)', async () => {
    render(
      <FieldRoot>
        <FieldLabel>Email</FieldLabel>
        <FieldControl id="mine" />
      </FieldRoot>,
    );
    await tick();
    expect(warned()).toBe(false);
  });

  it('a non-label asChild Label names it through aria-labelledby', async () => {
    render(
      <FieldRoot>
        <FieldLabel asChild>
          <span>Email</span>
        </FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    await tick();
    expect(warned()).toBe(false);
  });

  it.each([
    ['aria-label', { 'aria-label': 'Search' }],
    ['aria-labelledby', { 'aria-labelledby': 'somewhere' }],
    ['title', { title: 'Search' }],
  ])('%s names it', async (_name, props) => {
    render(<FieldControl {...props} />);
    await tick();
    expect(warned()).toBe(false);
  });

  it('a wrapping native label names it', async () => {
    render(
      <label>
        Name
        <FieldControl />
      </label>,
    );
    await tick();
    expect(warned()).toBe(false);
  });
});

describe('FieldControl:no-name under StrictMode', () => {
  it('a labelled control stays quiet through the double effect', async () => {
    render(
      <StrictMode>
        <FieldRoot>
          <FieldLabel>Email</FieldLabel>
          <FieldControl />
        </FieldRoot>
      </StrictMode>,
    );
    await tick();
    expect(warned()).toBe(false);
  });
});
