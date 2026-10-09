import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Blockquote } from './Blockquote';

/**
 * jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
 * never actually runs under jest-axe/jsdom (same caveat as Link.a11y.test.tsx) —
 * these assertions only prove each state renders with no structural a11y
 * violation. `Blockquote`'s contrast guarantee is proven numerically in
 * `packages/tokens/src/primitives/colors.test.ts`, which gates the text
 * pairings (`fg.default` and `fg.muted` on `bg.canvas` and on `bg.subtle`) and
 * records that the decorative rule is not gated (see the "Phase 2 Typography
 * `Blockquote` pass" comment there).
 */

const variants = ['rule', 'subtle', 'plain'] as const;
const colorSchemes = ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const;
const sizes = ['sm', 'md', 'lg'] as const;
const combos = variants.flatMap((variant) =>
  colorSchemes.flatMap((colorScheme) =>
    [true, false].map((withCaption) => [variant, colorScheme, withCaption] as const),
  ),
);

describe('Blockquote a11y', () => {
  it.each(combos)(
    'has zero axe violations with variant="%s" colorScheme="%s" caption=%s (structural only)',
    async (variant, colorScheme, withCaption) => {
      const { container } = render(
        <Blockquote.Root variant={variant} colorScheme={colorScheme}>
          <Blockquote.Content>Stay hungry. Stay foolish.</Blockquote.Content>
          {withCaption ? <Blockquote.Caption>Stewart Brand</Blockquote.Caption> : null}
        </Blockquote.Root>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it.each(sizes)('has zero axe violations with size="%s"', async (size) => {
    const { container } = render(
      <Blockquote.Root size={size}>
        <Blockquote.Content>Stay hungry. Stay foolish.</Blockquote.Content>
        <Blockquote.Caption>Stewart Brand</Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — caption placed before the quotation', async () => {
    const { container } = render(
      <Blockquote.Root>
        <Blockquote.Caption>Stewart Brand</Blockquote.Caption>
        <Blockquote.Content>Stay hungry. Stay foolish.</Blockquote.Content>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — cite URL and a cite element for the title of a work', async () => {
    const { container } = render(
      <Blockquote.Root>
        <Blockquote.Content cite="https://example.com/essay">
          <p>The medium is the message.</p>
        </Blockquote.Content>
        <Blockquote.Caption>
          Marshall McLuhan, <cite>Understanding Media</cite>
        </Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — a quotation in another language with lang on Content', async () => {
    const { container } = render(
      <Blockquote.Root>
        <Blockquote.Content lang="fr">Je pense, donc je suis.</Blockquote.Content>
        <Blockquote.Caption>René Descartes</Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — a right-to-left quotation', async () => {
    const { container } = render(
      <Blockquote.Root dir="rtl" lang="ar">
        <Blockquote.Content>العلم نور</Blockquote.Content>
        <Blockquote.Caption>مثل عربي</Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — a nested Blockquote', async () => {
    const { container } = render(
      <Blockquote.Root>
        <Blockquote.Content>
          <p>She wrote:</p>
          <Blockquote.Root variant="subtle">
            <Blockquote.Content>The inner quotation.</Blockquote.Content>
            <Blockquote.Caption>Inner source</Blockquote.Caption>
          </Blockquote.Root>
        </Blockquote.Content>
        <Blockquote.Caption>Outer source</Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — asChild on every part', async () => {
    const { container } = render(
      <Blockquote.Root asChild>
        <section aria-label="Quotation">
          <Blockquote.Content asChild>
            <blockquote>Stay hungry.</blockquote>
          </Blockquote.Content>
          <Blockquote.Caption asChild>
            <p>Stewart Brand</p>
          </Blockquote.Caption>
        </section>
      </Blockquote.Root>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Content rendered without a Root (degraded, still valid structure; a Caption alone would be invalid)', async () => {
    const { container } = render(<Blockquote.Content>No Root.</Blockquote.Content>);
    expect(await axe(container)).toHaveNoViolations();
  });

  // Sanity check that this suite can actually fail: an image with no alt text
  // inside the quotation is a real axe violation (`image-alt`), and jest-axe must
  // report it. Without this, "zero violations" everywhere above could be vacuous.
  it('reports a violation for an <img> without alt inside Content (sanity: the axe harness can fail)', async () => {
    const { container } = render(
      <Blockquote.Root>
        <Blockquote.Content>
          <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
        </Blockquote.Content>
      </Blockquote.Root>,
    );
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('image-alt');
  });
});
