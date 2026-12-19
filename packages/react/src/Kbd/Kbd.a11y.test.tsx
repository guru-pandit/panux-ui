import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Kbd } from './Kbd';

/**
 * jsdom has no layout engine, so axe-core's `color-contrast` rule does not run under
 * jest-axe: these assertions prove each state renders with no structural violation.
 * The contrast guarantee for the key text on its fill is gated numerically in
 * `packages/tokens/src/primitives/colors.dataDisplay.test.ts` (fg.default on bg.subtle,
 * light, dark and contrast).
 */
const variants = ['raised', 'outline', 'subtle'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const combos = variants.flatMap((variant) =>
  sizes.flatMap((size) => [true, false].map((withLabel) => [variant, size, withLabel] as const)),
);

describe('Kbd a11y', () => {
  it.each(combos)(
    'has zero axe violations with variant="%s" size="%s" label=%s',
    async (variant, size, withLabel) => {
      const { container } = render(
        <p>
          Press{' '}
          <Kbd variant={variant} size={size} label={withLabel ? 'Command' : undefined}>
            {withLabel ? '⌘' : 'Ctrl'}
          </Kbd>{' '}
          to continue.
        </p>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations for a nested combination', async () => {
    const { container } = render(
      <p>
        <kbd>
          <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd>
        </kbd>
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with asChild and a label', async () => {
    const { container } = render(
      <p>
        <Kbd asChild label="Escape">
          <kbd>⎋</kbd>
        </Kbd>
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations in a right-to-left context', async () => {
    const { container } = render(
      <p dir="rtl" lang="ar">
        اضغط <Kbd>Ctrl</Kbd>
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('reports a violation for an img without alt inside a key (sanity: the axe harness can fail)', async () => {
    const { container } = render(
      <Kbd>
        <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      </Kbd>,
    );
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('image-alt');
  });
});
