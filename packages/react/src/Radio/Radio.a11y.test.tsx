import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Field } from '../Field/Field';
import { Radio } from './Radio';

/**
 * jsdom has no layout or CSS engine, so axe-core's `color-contrast` rule never runs under
 * jest-axe: these assertions prove each state renders with no structural violation (names, roles,
 * ARIA validity, label and description wiring). The WCAG 2.2 AA contrast of the ring edge and the
 * dot in every scheme is gated numerically on the resolved tokens in
 * `packages/tokens/src/primitives/colors.forms.test.ts` (the "Toggles contrast" rows).
 */
const VARIANTS = ['solid', 'outline'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const SCHEMES = ['accent', 'neutral', 'danger', 'success', 'warning'] as const;
const THEMES = ['light', 'dark', 'contrast'] as const;

type ItemProps = Partial<Parameters<typeof Radio.Item>[0]>;

const items = (itemProps: ItemProps = {}) =>
  ['a', 'b'].map((value) => (
    <Radio.Item key={value} value={value} {...itemProps}>
      <Radio.Input />
      <Radio.Control>
        <Radio.Indicator />
      </Radio.Control>
      <Radio.Label>{`Plan ${value}`}</Radio.Label>
    </Radio.Item>
  ));

function Themed({ theme, children }: { theme: (typeof THEMES)[number]; children: ReactNode }) {
  return (
    <div className="panux-ui-theme" data-theme={theme}>
      {children}
    </div>
  );
}

describe('Radio a11y', () => {
  const states: Array<[string, Parameters<typeof Radio.Group>[0]]> = [
    ['unselected', {}],
    ['selected', { defaultValue: 'a' }],
    ['horizontal', { orientation: 'horizontal', defaultValue: 'b' }],
    ['disabled', { disabled: true }],
    ['disabled and selected', { disabled: true, defaultValue: 'a' }],
    ['read-only', { readOnly: true, defaultValue: 'a' }],
    ['required', { required: true }],
    ['invalid', { invalid: true }],
    ['invalid and selected', { invalid: true, defaultValue: 'a' }],
  ];

  it.each(states)('has zero axe violations: %s', async (_name, props) => {
    const { container } = render(
      <Radio.Group aria-label="Plan" name="plan" {...props}>
        {items()}
      </Radio.Group>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: one disabled item', async () => {
    const { container } = render(
      <Radio.Group aria-label="Plan" name="plan">
        {items().map((item, index) =>
          index === 0 ? (
            <Radio.Item key="d" value="d" disabled>
              <Radio.Input />
              <Radio.Label>Disabled</Radio.Label>
            </Radio.Item>
          ) : (
            item
          ),
        )}
      </Radio.Group>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: named only by aria-label, with no visible label', async () => {
    const { container } = render(
      <Radio.Group aria-label="Rating" name="rating">
        <Radio.Item value="1">
          <Radio.Input aria-label="One" />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
        </Radio.Item>
        <Radio.Item value="2">
          <Radio.Input aria-label="Two" />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
        </Radio.Item>
      </Radio.Group>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(THEMES.flatMap((t) => VARIANTS.flatMap((v) => SIZES.map((s) => [t, v, s] as const))))(
    'has zero axe violations in %s theme with variant="%s" size="%s" (structural only)',
    async (theme, variant, size) => {
      const { container } = render(
        <Themed theme={theme}>
          <Radio.Group aria-label="Plan" name="plan" defaultValue="a">
            {items({ variant, size })}
          </Radio.Group>
        </Themed>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(SCHEMES)(
    'has zero axe violations with colorScheme="%s", selected and not',
    async (scheme) => {
      const { container } = render(
        <Radio.Group aria-label="Plan" name="plan" defaultValue="a">
          {items({ colorScheme: scheme })}
        </Radio.Group>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations inside a Field: named by the Field label, with description and error', async () => {
    const { container } = render(
      <Field.Root invalid>
        <Field.Label>Plan</Field.Label>
        <Radio.Group name="plan">{items()}</Radio.Group>
        <Field.Description>Billed monthly</Field.Description>
        <Field.Error>Pick a plan</Field.Error>
      </Field.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations: a link inside a label', async () => {
    const { container } = render(
      <Radio.Group aria-label="Plan" name="plan">
        <Radio.Item value="a">
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>
            I accept the <a href="/terms">terms</a>
          </Radio.Label>
        </Radio.Item>
      </Radio.Group>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
