import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Em } from './Em';

describe('Em a11y', () => {
  // jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
  // never actually runs under jest-axe/jsdom (same caveat as Text.a11y.test.tsx
  // and Heading.a11y.test.tsx) — these assertions only prove each context
  // renders with no *structural* a11y violation. Em introduces no new token
  // pairing of its own to verify for contrast: it sets `font-style` only and
  // inherits `color` from whatever ancestor renders it (see Em.css.ts), so
  // there is nothing Em-specific for
  // `packages/tokens/src/primitives/colors.test.ts`'s contrast assertions to
  // cover beyond what Text's/Heading's own colorScheme contrast tests already
  // verify.

  it('has zero axe violations — bare Em', async () => {
    const { container } = render(<Em>emphasized</Em>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Em inside Text', async () => {
    const { container } = render(
      <Text>
        This is <Em>emphasized</Em> text.
      </Text>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Em inside Heading', async () => {
    const { container } = render(
      <Heading>
        A <Em>stressed</Em> heading.
      </Heading>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Em inside a plain <p>', async () => {
    const { container } = render(
      <p>
        A <Em>stressed</Em> paragraph.
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Em with `as`', async () => {
    const { container } = render(<Em as="cite">A cited work</Em>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Em with `asChild` onto <cite>', async () => {
    const { container } = render(
      <Em asChild>
        <cite>A cited work</cite>
      </Em>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — nested Em inside Em', async () => {
    const { container } = render(
      <Em>
        outer <Em>inner</Em> outer
      </Em>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Em inside a truncated Text', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Text truncate>
          A much longer line than fits, with <Em>emphasis</Em> inside it.
        </Text>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders a genuine <em> element with intact text content and no aria overrides', () => {
    render(<Em>emphasized text</Em>);
    const el = screen.getByText('emphasized text');
    expect(el.tagName).toBe('EM');
    expect(el.textContent).toBe('emphasized text');
    expect(el).not.toHaveAttribute('aria-hidden');
    expect(el).not.toHaveAttribute('aria-label');
  });
});
