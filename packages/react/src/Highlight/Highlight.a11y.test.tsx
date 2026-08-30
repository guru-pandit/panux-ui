import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Highlight } from './Highlight';

/**
 * jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
 * never actually runs under jest-axe/jsdom (same caveat as every other
 * Typography component's own `.a11y.test.tsx` — see `Mark.a11y.test.tsx`'s
 * header comment). `Highlight` paints nothing itself — every real
 * background/foreground surface belongs to the composed `Mark`, whose own
 * numeric WCAG 2.2 AA contrast guarantee is already proven in
 * `packages/tokens/src/primitives/colors.test.ts`. These assertions prove
 * each context renders with no *structural* a11y violation.
 */
describe('Highlight a11y', () => {
  it('has zero axe violations — no match', async () => {
    const { container } = render(<Highlight query="zebra">the quick fox jumps</Highlight>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — single hit', async () => {
    const { container } = render(<Highlight query="fox">the quick fox jumps</Highlight>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — multiple hits', async () => {
    const { container } = render(
      <Highlight query={['quick', 'fox']}>the quick brown fox jumps</Highlight>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['neutral', 'accent', 'danger', 'success', 'warning'] as const)(
    'has zero axe violations with colorScheme="%s" (structural only — see comment above, not a contrast check)',
    async (colorScheme) => {
      const { container } = render(
        <Highlight query="fox" colorScheme={colorScheme}>
          the quick fox jumps
        </Highlight>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations — announce set', async () => {
    const { container } = render(
      <Highlight query="fox" announce={{ start: 'match: ', end: ' :end' }}>
        the quick fox jumps
      </Highlight>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — as="p"', async () => {
    const { container } = render(
      <Highlight as="p" query="fox">
        the quick fox jumps
      </Highlight>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — inside Text as="p"', async () => {
    const { container } = render(
      <Text as="p">
        <Highlight query="fox">the quick fox jumps</Highlight>
      </Text>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — inside a Heading', async () => {
    const { container } = render(
      <Heading>
        <Highlight query="fox">the quick fox jumps</Highlight>
      </Heading>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('wrapper carries no role/aria-* of its own', () => {
    const { container } = render(<Highlight query="fox">the quick fox jumps</Highlight>);
    const wrapper = container.firstElementChild;
    expect(wrapper).not.toBeNull();
    const ownAriaOrRoleAttrs = Array.from(wrapper?.attributes ?? [])
      .map((attr) => attr.name)
      .filter((name) => name === 'role' || name.startsWith('aria-'));
    expect(ownAriaOrRoleAttrs).toEqual([]);
  });

  it('the accessible text content is unaltered by the splitting', () => {
    const { container } = render(
      <Highlight query={['quick', 'fox']}>the quick brown fox jumps</Highlight>,
    );
    expect(container.textContent).toBe('the quick brown fox jumps');
  });
});
