import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Card } from './Card';

/**
 * jsdom has no layout engine, so axe-core's `color-contrast` rule does not run under
 * jest-axe: these assertions prove each state renders with no structural violation
 * (link and button names, heading and nesting rules). The focus ring and the muted
 * text are gated numerically in the token colour tests.
 */
const variants = ['outline', 'subtle', 'elevated'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const radii = ['none', 'sm', 'md', 'lg', 'full'] as const;

const parts = (
  <>
    <Card.Header>
      <Card.Title>Pro plan</Card.Title>
      <Card.Description>For growing teams</Card.Description>
    </Card.Header>
    <Card.Body>Unlimited projects.</Card.Body>
    <Card.Footer>Billed monthly</Card.Footer>
  </>
);

describe('Card a11y', () => {
  it.each(variants.flatMap((v) => sizes.map((s) => [v, s] as const)))(
    'has zero axe violations with variant="%s" size="%s"',
    async (v, s) => {
      const { container } = render(
        <Card.Root variant={v} size={s}>
          {parts}
        </Card.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(radii)('has zero axe violations with radius="%s"', async (radius) => {
    const { container } = render(<Card.Root radius={radius}>{parts}</Card.Root>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations when interactive, with a link in the Title', async () => {
    const { container } = render(
      <Card.Root interactive>
        <Card.Header>
          <Card.Title>
            <a href="/plans/pro">Pro plan</a>
          </Card.Title>
          <Card.Description>For growing teams</Card.Description>
        </Card.Header>
        <Card.Body>Unlimited projects.</Card.Body>
      </Card.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations when interactive with a button in the Title and another in the Footer', async () => {
    const { container } = render(
      <Card.Root interactive>
        <Card.Header>
          <Card.Title>
            <button type="button">Open</button>
          </Card.Title>
        </Card.Header>
        <Card.Footer>
          <button type="button">Save</button>
        </Card.Footer>
      </Card.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with asChild parts and in a right-to-left context', async () => {
    const { container } = render(
      <div dir="rtl" lang="ar">
        <Card.Root asChild>
          <article>
            <Card.Header asChild>
              <header>
                <Card.Title asChild>
                  <h2>الخطة</h2>
                </Card.Title>
              </header>
            </Card.Header>
            <Card.Body>المحتوى</Card.Body>
          </article>
        </Card.Root>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('reports a violation for an empty link in the Title (sanity: the axe harness can fail)', async () => {
    const { container } = render(
      <Card.Root interactive>
        <Card.Title>
          <a href="/x" />
        </Card.Title>
      </Card.Root>,
    );
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('link-name');
  });
});
