import { VisuallyHidden } from '@panux-ui/core/visually-hidden';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Link } from './Link';

/**
 * jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
 * never actually runs under jest-axe/jsdom (same caveat as
 * Code.a11y.test.tsx/Mark.a11y.test.tsx) — these assertions only prove each
 * context renders with no structural a11y violation. `Link`'s actual WCAG 2.2
 * AA contrast guarantee is proven numerically in
 * `packages/tokens/src/primitives/colors.test.ts`: the "%s meets WCAG AA
 * (>= 4.5:1)" rows (the four status `.text` steps and `fg.muted` on
 * `bg.canvas` and `bg.subtle`, e.g. "light accent.text on bg.subtle (Link)")
 * and the "%s meets WCAG 1.4.11 non-text contrast (>= 3:1)" rows (the focus
 * ring). Every state below is a structural check only.
 */

const RouterLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'>>(
  function RouterLink(props, ref) {
    return <a ref={ref} {...props} />;
  },
);

const variants = ['inline', 'standalone'] as const;
const colorSchemes = ['neutral', 'muted', 'accent', 'danger', 'success', 'warning'] as const;
const combos = variants.flatMap((variant) =>
  colorSchemes.map((colorScheme) => [variant, colorScheme] as const),
);

describe('Link a11y', () => {
  it('has zero axe violations — bare Link', async () => {
    const { container } = render(<Link href="/docs">Docs</Link>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(combos)(
    'has zero axe violations with variant="%s" colorScheme="%s" (structural only)',
    async (variant, colorScheme) => {
      const { container } = render(
        <Link href="/docs" variant={variant} colorScheme={colorScheme}>
          Docs
        </Link>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations — external link with a VisuallyHidden new-tab announcement', async () => {
    const { container } = render(
      <Link href="https://example.com" target="_blank">
        Example
        <VisuallyHidden> (opens in a new tab)</VisuallyHidden>
      </Link>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — external={true} without target', async () => {
    const { container } = render(
      <Link href="https://example.com" external>
        Example
      </Link>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — asChild with a router-like child component', async () => {
    const { container } = render(
      <Link asChild>
        <RouterLink href="/docs">Docs</RouterLink>
      </Link>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — `as` a router-like component', async () => {
    const { container } = render(
      <Link as={RouterLink} href="/docs">
        Docs
      </Link>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — icon-only link with an aria-label', async () => {
    const { container } = render(
      <Link href="/home" aria-label="Home">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
          <path d="M8 1 1 8h2v7h4v-4h2v4h4V8h2z" />
        </svg>
      </Link>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Link inside Text', async () => {
    const { container } = render(
      <Text as="p">
        Read the <Link href="/docs">docs</Link> to get started.
      </Text>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Link inside Heading', async () => {
    const { container } = render(
      <Heading>
        <Link href="#section">Section</Link>
      </Heading>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Link inside a plain <p>', async () => {
    const { container } = render(
      <p>
        See <Link href="/docs">the docs</Link>.
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Sanity check that this suite can actually fail: a link with no accessible
  // name is a real axe violation (`link-name`), and jest-axe must report it.
  // Without this, "zero violations" everywhere above could be vacuous.
  it('reports a violation for an empty link (sanity: the axe harness can fail)', async () => {
    const { container } = render(<Link href="/docs" />);
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('link-name');
  });
});

// Gap tests added by the Phase 3 test review of Link.
describe('Link a11y — gap states (test review)', () => {
  it('has zero axe violations — aria-current="page" link', async () => {
    const { container } = render(
      <nav aria-label="Main">
        <Link href="/docs" variant="standalone" aria-current="page">
          Docs
        </Link>
      </nav>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — asChild external link with VisuallyHidden announcement', async () => {
    const { container } = render(
      <Link asChild>
        <a href="https://example.com" target="_blank">
          Example
          <VisuallyHidden> (opens in a new tab)</VisuallyHidden>
        </a>
      </Link>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
