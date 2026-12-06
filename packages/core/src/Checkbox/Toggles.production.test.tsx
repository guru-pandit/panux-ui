import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { RadioControl, RadioGroup, RadioInput, RadioItem } from '../RadioGroup/RadioGroup';
import { SwitchRoot } from '../Switch/Switch';
import {
  CheckboxControl,
  CheckboxGroup,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
} from './Checkbox';
import { RadioFixture, SwitchFixture, tick } from './toggleTestUtils';

// The development-only checks of the three toggle entries stay silent in a production build: no throw for a Root without its Input, no warning for two labels or a nameless radio group.
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('toggles in production', () => {
  it('a Checkbox.Root, a RadioItem and a Switch.Root without their Input render without throwing', async () => {
    expect(() =>
      render(
        <>
          <CheckboxRoot>no input</CheckboxRoot>
          <SwitchRoot>no input</SwitchRoot>
          <RadioGroup>
            <RadioItem value="a">no input</RadioItem>
          </RadioGroup>
        </>,
      ),
    ).not.toThrow();
    await tick(20);
  });

  it('two labels on one input do not warn', async () => {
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
    render(
      <FieldRoot>
        <FieldLabel>Field label</FieldLabel>
        <SwitchFixture />
      </FieldRoot>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it('a nameless radio group inside a form does not warn', async () => {
    render(
      <form>
        <RadioFixture aria-label="size" />
      </form>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it('duplicate item values in a Checkbox.Group and a RadioGroup do not warn', async () => {
    render(
      <>
        <CheckboxGroup aria-label="dup">
          {[0, 1].map((key) => (
            <CheckboxRoot key={key} value="x">
              <CheckboxInput />
              <CheckboxControl />
            </CheckboxRoot>
          ))}
        </CheckboxGroup>
        <RadioGroup aria-label="dup-radio" name="r">
          {[0, 1].map((key) => (
            <RadioItem key={key} value="x">
              <RadioInput />
              <RadioControl />
            </RadioItem>
          ))}
        </RadioGroup>
      </>,
    );
    await tick(20);
    expect(warn).not.toHaveBeenCalled();
  });
});
