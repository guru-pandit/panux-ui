import {
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  FieldsetLegend,
  FieldsetRoot,
} from '@panux-ui/core/field';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names,
 * roles, ARIA validity, label and description wiring). The contrast of the edge, the text, the
 * placeholder and the stepper glyphs in the invalid and disabled states is gated numerically on
 * the real resolved tokens in `packages/tokens/src/primitives/colors.forms.test.ts`.
 */
const VARIANTS = ['outline', 'subtle'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

function Parts({ input = {}, root = {} }: { input?: object; root?: object }) {
  return (
    <NumberInputRoot defaultValue={3} {...root}>
      <NumberInputInput aria-label="Quantity" {...input} />
      <NumberInputDecrement />
      <NumberInputIncrement />
    </NumberInputRoot>
  );
}

// The axe matrices (every variant, size and scheme; Field; Fieldset) run for several seconds under a loaded full gate;
// the 5 s default timed out in a forced gate run and left axe running for the next test.
vi.setConfig({ testTimeout: 30_000 });

describe('NumberInput a11y', () => {
  it('has zero axe violations: default, named by aria-label', async () => {
    const { container } = render(<Parts />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: empty, with a placeholder, and with a range', async () => {
    const { container } = render(
      <>
        <Parts root={{ defaultValue: null }} input={{ placeholder: '0' }} />
        <Parts root={{ min: 0, max: 10, defaultValue: 10 }} input={{ 'aria-label': 'Bounded' }} />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: steppers named with an aria-label', async () => {
    const { container } = render(
      <NumberInputRoot defaultValue={1}>
        <NumberInputInput aria-label="Quantity" />
        <NumberInputDecrement aria-label="Decrease quantity" />
        <NumberInputIncrement aria-label="Increase quantity" />
      </NumberInputRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: default names, at min, at max and asChild steppers', async () => {
    const { container } = render(
      <>
        <NumberInputRoot defaultValue={0} min={0} max={5}>
          <NumberInputInput aria-label="At min" />
          <NumberInputDecrement />
          <NumberInputIncrement />
        </NumberInputRoot>
        <NumberInputRoot defaultValue={5} min={0} max={5}>
          <NumberInputInput aria-label="At max" />
          <NumberInputDecrement />
          <NumberInputIncrement />
        </NumberInputRoot>
        <NumberInputRoot defaultValue={2}>
          <NumberInputInput aria-label="As child" />
          <NumberInputDecrement asChild>
            <button aria-label="Fewer">-</button>
          </NumberInputDecrement>
          <NumberInputIncrement asChild>
            <button>+</button>
          </NumberInputIncrement>
        </NumberInputRoot>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: disabled, read-only, required and invalid', async () => {
    const { container } = render(
      <>
        <Parts root={{ disabled: true }} input={{ 'aria-label': 'A' }} />
        <Parts root={{ readOnly: true }} input={{ 'aria-label': 'B' }} />
        <Parts root={{ required: true }} input={{ 'aria-label': 'C' }} />
        <Parts root={{ invalid: true }} input={{ 'aria-label': 'D' }} />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: every variant, size and scheme', async () => {
    const { container } = render(
      <>
        {VARIANTS.flatMap((variant) =>
          SIZES.flatMap((size) =>
            SCHEMES.map((colorScheme) => (
              <Parts
                key={`${variant}${size}${colorScheme}`}
                input={{
                  variant,
                  size,
                  colorScheme,
                  'aria-label': `${variant} ${size} ${colorScheme}`,
                }}
              />
            )),
          ),
        )}
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: in a Field with a description, then with an error', async () => {
    const { container } = render(
      <FieldRoot invalid>
        <FieldLabel>Quantity</FieldLabel>
        <FieldDescription>How many</FieldDescription>
        <NumberInputRoot defaultValue={2}>
          <NumberInputInput />
          <NumberInputDecrement />
          <NumberInputIncrement />
        </NumberInputRoot>
        <FieldError>Too many</FieldError>
      </FieldRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: in a Fieldset, disabled', async () => {
    const { container } = render(
      <FieldsetRoot disabled>
        <FieldsetLegend>Order</FieldsetLegend>
        <FieldRoot>
          <FieldLabel>Quantity</FieldLabel>
          <NumberInputRoot defaultValue={2}>
            <NumberInputInput />
            <NumberInputDecrement />
            <NumberInputIncrement />
          </NumberInputRoot>
        </FieldRoot>
      </FieldsetRoot>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations after interaction (stepped and at a bound)', async () => {
    const user = userEvent.setup();
    const { container, getByRole } = render(<Parts root={{ max: 4 }} />);
    await user.click(getByRole('spinbutton'));
    await user.keyboard('{ArrowUp}');
    expect(getByRole('spinbutton').getAttribute('aria-valuenow')).toBe('4');
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES)('has zero axe violations: variants and states in the %s theme', async (theme) => {
    const { container } = render(
      <Themed theme={theme}>
        <Parts input={{ variant: 'subtle', 'aria-label': 'One' }} />
        <Parts root={{ invalid: true }} input={{ 'aria-label': 'Two' }} />
        <Parts root={{ disabled: true }} input={{ 'aria-label': 'Three' }} />
      </Themed>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('NumberInput a11y in right to left', () => {
  it('has zero axe violations: default, disabled and read-only under dir="rtl"', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <Parts />
        <Parts input={{ 'aria-label': 'Disabled' }} root={{ disabled: true }} />
        <Parts input={{ 'aria-label': 'Read only' }} root={{ readOnly: true }} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
