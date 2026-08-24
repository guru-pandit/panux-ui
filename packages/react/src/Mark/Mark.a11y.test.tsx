import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Mark } from './Mark';

/**
 * jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
 * never actually runs under jest-axe/jsdom (same caveat as
 * Text.a11y.test.tsx/Heading.a11y.test.tsx/Em.a11y.test.tsx) — these
 * assertions only prove each context renders with no *structural* a11y
 * violation. This is the first Typography component where that gap is
 * genuinely load-bearing rather than a formality: `Mark` (unlike `Em`) has a
 * real `--panux-mark-background`/`--panux-mark-color` surface of its own,
 * so its actual WCAG 2.2 AA contrast guarantee is proven numerically instead,
 * in `packages/tokens/src/primitives/colors.test.ts`'s
 * `fg.default` on each `{neutral,accent,danger,success,warning}.bg` pairing
 * — not by anything in this file.
 */
describe('Mark a11y', () => {
  it('has zero axe violations — bare Mark', async () => {
    const { container } = render(<Mark>highlighted</Mark>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['neutral', 'accent', 'danger', 'success', 'warning'] as const)(
    'has zero axe violations with colorScheme="%s" (structural only — see comment above, not a contrast check)',
    async (colorScheme) => {
      const { container } = render(<Mark colorScheme={colorScheme}>highlighted</Mark>);
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations — Mark inside Text', async () => {
    const { container } = render(
      <Text>
        This is <Mark>highlighted</Mark> text.
      </Text>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Mark inside Heading', async () => {
    const { container } = render(
      <Heading>
        A <Mark>highlighted</Mark> heading.
      </Heading>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Mark inside a plain <p>', async () => {
    const { container } = render(
      <p>
        A <Mark>highlighted</Mark> paragraph.
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Mark with `as`', async () => {
    const { container } = render(<Mark as="span">highlighted</Mark>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Mark with `asChild`', async () => {
    const { container } = render(
      <Mark asChild>
        <span>highlighted</span>
      </Mark>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Mark with `announce`', async () => {
    const { container } = render(
      <Mark announce={{ start: 'highlighted:', end: 'end highlight' }}>match</Mark>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — multiple Marks in one paragraph', async () => {
    const { container } = render(
      <p>
        The <Mark colorScheme="warning">first</Mark> and{' '}
        <Mark colorScheme="accent">second</Mark> highlighted terms.
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Mark inside a truncated Text', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Text truncate>
          A much longer line than fits, with <Mark>a highlight</Mark> inside it.
        </Text>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders a genuine <mark> element with intact text content and no role/aria overrides', () => {
    render(<Mark>highlighted text</Mark>);
    const el = screen.getByText('highlighted text');
    expect(el.tagName).toBe('MARK');
    expect(el.textContent).toBe('highlighted text');
    // Pins the "no role=mark" Q5-adjacent decision as a test — see Mark.tsx's
    // JSDoc: uneven assistive-tech support, redundant with the native
    // element.
    expect(el).not.toHaveAttribute('role');
    expect(el).not.toHaveAttribute('aria-hidden');
    expect(el).not.toHaveAttribute('aria-label');
  });
});
