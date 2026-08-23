import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Text } from './Text';

describe('Text a11y', () => {
  it('has zero axe violations', async () => {
    const { container } = render(<Text>Some readable text</Text>);
    expect(await axe(container)).toHaveNoViolations();
  });

  // jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
  // never actually runs under jest-axe/jsdom (no computed styles to sample) —
  // these six assertions only prove each colorScheme renders with no
  // *structural* a11y violation (e.g. a stray landmark/aria issue), NOT that
  // the color itself clears WCAG 2.2 AA contrast. That numeric guarantee is
  // `packages/tokens/src/primitives/colors.test.ts`'s real relative-luminance
  // assertions against every colorScheme's token pairing (including the two
  // new success/warning steps added in this pass) — the docs-page-pattern.md
  // Manual QA checklist below still requires an eyeballed pass in an actual
  // browser (light/dark/high-contrast) since neither of these is a substitute
  // for that.
  it.each(['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const)(
    'has zero axe violations with colorScheme="%s" (structural only — see comment above, not a contrast check)',
    async (colorScheme) => {
      const { container } = render(<Text colorScheme={colorScheme}>Some readable text</Text>);
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations when truncated', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Text truncate>A much longer line of text than the container can fit on one line.</Text>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations when line-clamped', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Text lineClamp={2}>A much longer paragraph of text than the container can fit on two lines.</Text>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations rendered as a paragraph', async () => {
    const { container } = render(<Text as="p">Some readable text</Text>);
    expect(await axe(container)).toHaveNoViolations();
  });

  // The docs page's stated rationale for not needing a VisuallyHidden
  // full-text fallback: truncation/clamping is CSS-only, so the full string
  // stays in the DOM (and therefore in the accessible name, computed from
  // text content since Text renders no aria-label/aria-labelledby) — verify
  // that claim directly, not just that the truncate/clamp class applies.
  describe('accessible-name preservation under truncation/clamping', () => {
    const fullText =
      'A much longer line of text than the container can fit, which must remain fully readable by assistive technology despite being visually clipped.';

    it('keeps the full text content in the DOM when truncate is set — nothing is hidden or summarized', () => {
      render(
        <div style={{ width: 80 }}>
          <Text truncate>{fullText}</Text>
        </div>,
      );
      // getByText does an exact match against the full string by default —
      // if truncate had hidden/clipped the DOM text (rather than only
      // applying a CSS ellipsis), this query would fail to find it.
      const el = screen.getByText(fullText);
      expect(el.textContent).toBe(fullText);
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('aria-hidden');
    });

    it('keeps the full text content in the DOM when lineClamp is set — nothing is hidden or summarized', () => {
      render(
        <div style={{ width: 80 }}>
          <Text lineClamp={2}>{fullText}</Text>
        </div>,
      );
      const el = screen.getByText(fullText);
      expect(el.textContent).toBe(fullText);
      expect(el).not.toHaveAttribute('aria-label');
      expect(el).not.toHaveAttribute('aria-hidden');
    });
  });
});
