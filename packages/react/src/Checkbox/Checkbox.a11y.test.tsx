import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Field } from '../Field/Field';
import { Checkbox } from './Checkbox';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names, roles,
 * ARIA validity, label and description wiring). The WCAG 2.2 AA contrast of the box edge and the
 * mark in every scheme is gated numerically on the resolved tokens in
 * `packages/tokens/src/primitives/colors.forms.test.ts` (the "Toggles contrast" rows).
 */
const VARIANTS = ['solid', 'outline'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

function Box(props: Parameters<typeof Checkbox.Root>[0]) {
  return (
    <Checkbox.Root {...props}>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>Accept the terms</Checkbox.Label>
    </Checkbox.Root>
  );
}

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('Checkbox a11y', () => {
  const states: Array<[string, Parameters<typeof Checkbox.Root>[0]]> = [
    ['unchecked', {}],
    ['checked', { defaultChecked: true }],
    ['indeterminate', { checked: 'indeterminate', onCheckedChange: () => {} }],
    ['disabled', { disabled: true }],
    ['disabled and checked', { disabled: true, defaultChecked: true }],
    ['read-only', { readOnly: true }],
    ['required', { required: true }],
    ['invalid', { invalid: true }],
    ['invalid and checked', { invalid: true, defaultChecked: true }],
  ];

  it.each(states)('has zero axe violations: %s', async (_name, props) => {
    const { container } = render(<Box {...props} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: named only by aria-label, with no visible label', async () => {
    const { container } = render(
      <Checkbox.Root>
        <Checkbox.Input aria-label="Select row" />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SIZES.map((s) => [t, v, s] as const))))(
    'has zero axe violations in %s theme with variant="%s" size="%s" (structural only)',
    async (theme, variant, size) => {
      const { container } = render(
        <Themed theme={theme}>
          <Box variant={variant} size={size} defaultChecked />
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(SCHEMES)(
    'has zero axe violations with colorScheme="%s", checked and unchecked',
    async (scheme) => {
      const { container } = render(
        <>
          <Box colorScheme={scheme} />
          <Box colorScheme={scheme} defaultChecked />
        </>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations inside a Field: label, description and the error message', async () => {
    const { container } = render(
      <Field.Root invalid>
        <Field.Label>Notifications</Field.Label>
        <Checkbox.Root>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
        </Checkbox.Root>
        <Field.Description>Sent weekly</Field.Description>
        <Field.Error>Required</Field.Error>
      </Field.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a link inside the label', async () => {
    const { container } = render(
      <Checkbox.Root>
        <Checkbox.Input />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>
          I accept the <a href="/terms">terms</a>
        </Checkbox.Label>
      </Checkbox.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  describe('Checkbox.Group', () => {
    const items = ['a', 'b'].map((value) => (
      <Checkbox.Root key={value} value={value}>
        <Checkbox.Input />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>{`Item ${value}`}</Checkbox.Label>
      </Checkbox.Root>
    ));

    it.each([
      ['default', {}],
      ['horizontal', { orientation: 'horizontal' as const }],
      ['with a checked item', { defaultValue: ['a'] }],
      ['disabled', { disabled: true }],
      ['read-only', { readOnly: true }],
      ['invalid', { invalid: true }],
    ])('has zero axe violations: %s', async (_name, props) => {
      const { container } = render(
        <Checkbox.Group aria-label="Toppings" name="t" {...props}>
          {items}
        </Checkbox.Group>,
      );
      expect(await axe(container)).toHaveNoViolations();
    });

    it('has zero axe violations inside a Field: named by the Field label, with description and error', async () => {
      const { container } = render(
        <Field.Root invalid>
          <Field.Label>Toppings</Field.Label>
          <Checkbox.Group name="t">{items}</Checkbox.Group>
          <Field.Description>Pick any</Field.Description>
          <Field.Error>Pick one</Field.Error>
        </Field.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
