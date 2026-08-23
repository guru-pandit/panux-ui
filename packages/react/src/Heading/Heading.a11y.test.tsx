import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Heading } from './Heading';

describe('Heading a11y', () => {
  it('has zero axe violations across levels 1-6', async () => {
    const { container } = render(
      <>
        <Heading level={1}>h1</Heading>
        <Heading level={2}>h2</Heading>
        <Heading level={3}>h3</Heading>
        <Heading level={4}>h4</Heading>
        <Heading level={5}>h5</Heading>
        <Heading level={6}>h6</Heading>
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
  // never actually runs under jest-axe/jsdom — same caveat as
  // Text.a11y.test.tsx. These six assertions only prove each colorScheme
  // renders with no *structural* a11y violation, not that the color itself
  // clears WCAG 2.2 AA contrast (that's
  // packages/tokens/src/primitives/colors.test.ts's job — no new pairings
  // introduced by Heading, since its colorScheme set is byte-identical to
  // Text's).
  it.each(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const)(
    'has zero axe violations with colorScheme="%s" (structural only — see comment above, not a contrast check)',
    async (colorScheme) => {
      const { container } = render(<Heading colorScheme={colorScheme}>Section title</Heading>);
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations when truncated', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Heading truncate>A much longer heading than the container can fit on one line.</Heading>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations when line-clamped', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Heading lineClamp={2}>
          A much longer heading than the container can fit on two lines.
        </Heading>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // The docs page's stated rationale for not needing a VisuallyHidden
  // full-text fallback: truncation/clamping is CSS-only, so the full string
  // stays in the DOM and therefore in the accessible name — verify that
  // claim directly, mirroring Text.a11y.test.tsx's equivalent block.
  describe('accessible-name preservation under truncation/clamping', () => {
    const fullText =
      'A much longer heading than the container can fit, which must remain fully readable by assistive technology despite being visually clipped.';

    it('keeps the full text content in the DOM when truncate is set — nothing is hidden or summarized', () => {
      render(
        <div style={{ width: 80 }}>
          <Heading truncate>{fullText}</Heading>
        </div>,
      );
      const el = screen.getByText(fullText);
      expect(el.textContent).toBe(fullText);
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('aria-hidden');
    });

    it('keeps the full text content in the DOM when lineClamp is set — nothing is hidden or summarized', () => {
      render(
        <div style={{ width: 80 }}>
          <Heading lineClamp={2}>{fullText}</Heading>
        </div>,
      );
      const el = screen.getByText(fullText);
      expect(el.textContent).toBe(fullText);
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('aria-hidden');
    });
  });

  // Regression test backing the Accessibility section's documented caveat
  // (heading.mdx): `asChild` onto a non-heading element drops the heading
  // role entirely — Heading renders no `role="heading"` fallback, so the
  // consumer is fully responsible for the accessible semantics of whatever
  // element they hand to `asChild`.
  describe('asChild onto a non-heading element drops the heading role (documented caveat)', () => {
    it('renders no h1-h6 tag and no role="heading" when asChild targets a <div>', () => {
      render(
        <Heading asChild level={2} data-testid="h">
          <div>Not a real heading</div>
        </Heading>,
      );
      const el = screen.getByTestId('h');
      expect(el.tagName).toBe('DIV');
      expect(el).not.toHaveAttribute('role', 'heading');
      expect(screen.queryByRole('heading')).toBeNull();
    });

    it('has zero axe violations even though the heading role is gone (asChild is a deliberate escape hatch, not a bug)', async () => {
      const { container } = render(
        <Heading asChild level={2}>
          <div>Not a real heading</div>
        </Heading>,
      );
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
