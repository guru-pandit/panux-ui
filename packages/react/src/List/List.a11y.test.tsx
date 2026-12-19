import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { List } from './List';

/**
 * jsdom has no layout engine, so axe-core's `color-contrast` rule does not run under
 * jest-axe: these assertions prove each state renders with no structural violation
 * (list and listitem structure, role="list" on a marker-less list, hidden indicators).
 * The marker colour (`fg.muted` on the canvas) is gated numerically at 4.5:1 in the
 * token colour tests.
 */
const variants = ['plain', 'divided'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const markers = ['default', 'none'] as const;

const items = (
  <>
    <List.Item>First</List.Item>
    <List.Item>Second</List.Item>
  </>
);

describe('List a11y', () => {
  it.each(variants.flatMap((variant) => sizes.map((size) => [variant, size] as const)))(
    'has zero axe violations with variant="%s" size="%s"',
    async (variant, size) => {
      const { container } = render(
        <List.Root variant={variant} size={size}>
          {items}
        </List.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(markers)(
    'has zero axe violations with marker="%s", unordered and ordered',
    async (marker) => {
      const { container } = render(
        <>
          <List.Root marker={marker}>{items}</List.Root>
          <List.Root ordered marker={marker} start={2} reversed>
            {items}
          </List.Root>
        </>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations with indicators', async () => {
    const { container } = render(
      <List.Root marker="none">
        <List.Item>
          <List.Indicator>✓</List.Indicator>
          Done
        </List.Item>
        <List.Item>
          <List.Indicator>✓</List.Indicator>
          Also done
        </List.Item>
      </List.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with nested lists', async () => {
    const { container } = render(
      <List.Root>
        <List.Item>
          Parent
          <List.Root ordered>
            <List.Item>Child</List.Item>
          </List.Root>
        </List.Item>
      </List.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with asChild parts and in a right-to-left context', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <List.Root asChild marker="none">
          <ul>
            <List.Item asChild>
              <li>واحد</li>
            </List.Item>
          </ul>
        </List.Root>
        <List.Root>{items}</List.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('reports a violation for a list item outside a list (sanity: the axe harness can fail)', async () => {
    const { container } = render(
      <ul>
        <div>
          <li>bad</li>
        </div>
      </ul>,
    );
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('list');
  });
});
