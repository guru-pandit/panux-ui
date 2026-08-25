import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { describe, expect, it } from 'vitest';
import { Heading } from '../Heading/Heading';
import { Text } from '../Text/Text';
import { Code } from './Code';

/**
 * jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
 * never actually runs under jest-axe/jsdom (same caveat as
 * Text.a11y.test.tsx/Heading.a11y.test.tsx/Em.a11y.test.tsx/
 * Mark.a11y.test.tsx) — these assertions only prove each context renders
 * with no *structural* a11y violation. `Code`'s actual WCAG 2.2 AA contrast
 * guarantee for its `subtle` surface (`fg.default` on `bg.subtle`) is proven
 * numerically instead, in
 * `packages/tokens/src/primitives/colors.test.ts` — and the `outline`
 * variant's border is DELIBERATELY not gated on a contrast assertion at all
 * (it's decorative, see Code.tsx's JSDoc and Code.css.ts's `outline` step
 * comment).
 */
describe('Code a11y', () => {
  it('has zero axe violations — bare Code', async () => {
    const { container } = render(<Code>const x = 1;</Code>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['subtle', 'outline', 'plain'] as const)(
    'has zero axe violations with variant="%s" (structural only — see comment above, not a contrast check)',
    async (variant) => {
      const { container } = render(<Code variant={variant}>const x = 1;</Code>);
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations — Code inside Text', async () => {
    const { container } = render(
      <Text>
        Run <Code>npm install</Code> to get started.
      </Text>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code inside Heading', async () => {
    const { container } = render(
      <Heading>
        The <Code>panux</Code> CLI
      </Heading>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code inside a plain <p>', async () => {
    const { container } = render(
      <p>
        Run <Code>npm install</Code> to get started.
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code inside a <pre> (the `plain` composition, D4)', async () => {
    const { container } = render(
      <pre>
        <Code variant="plain">{'function greet() {\n  return "hi";\n}'}</Code>
      </pre>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code with `as="samp"`', async () => {
    const { container } = render(<Code as="samp">Output: 42</Code>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code with `as="var"`', async () => {
    const { container } = render(<Code as="var">x</Code>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code with `asChild`', async () => {
    const { container } = render(
      <Code asChild>
        <span>const x = 1;</span>
      </Code>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — multiple Code spans in one paragraph', async () => {
    const { container } = render(
      <p>
        Rename <Code>foo.ts</Code> to <Code>bar.ts</Code> and re-run <Code>npm run build</Code>.
      </p>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations — Code inside a truncated Text', async () => {
    const { container } = render(
      <div style={{ width: 80 }}>
        <Text truncate>
          A much longer line than fits, with <Code>a.very.long.command()</Code> inside it.
        </Text>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders a genuine <code> element with intact text content and no role/aria overrides', () => {
    render(<Code>const x = 1;</Code>);
    const el = screen.getByText('const x = 1;');
    expect(el.tagName).toBe('CODE');
    expect(el.textContent).toBe('const x = 1;');
    expect(el).not.toHaveAttribute('role');
    expect(el).not.toHaveAttribute('aria-hidden');
    expect(el).not.toHaveAttribute('aria-label');
  });
});
