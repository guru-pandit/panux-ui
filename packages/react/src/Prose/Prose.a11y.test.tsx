import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Blockquote } from '../Blockquote/Blockquote';
import { Code } from '../Code/Code';
import { Heading } from '../Heading/Heading';
import { Link } from '../Link/Link';
import { Text } from '../Text/Text';
import { Prose } from './Prose';

/**
 * jsdom has no rendering/layout engine, so axe-core's `color-contrast` rule
 * never runs under jest-axe/jsdom (same caveat as Blockquote.a11y.test.tsx).
 * These assertions prove the structure of the content Prose is documented to
 * style has no violation, in every state the component has. `Prose`'s contrast
 * guarantee is the token pairings it reads (`fg.default`/`fg.muted` on
 * `bg.canvas` and `bg.subtle`, `accent.text`, `warning.bg` with `fg.default`),
 * gated numerically in `packages/tokens/src/primitives/colors.test.ts`.
 */

const sizes = ['md', 'lg'] as const;
const measures = ['narrow', 'default', 'wide', 'none'] as const;
const combos = sizes.flatMap((size) => measures.map((measure) => [size, measure] as const));

// Every element the component styles, in valid, accessible markup.
const gallery: ReactNode = (
  <>
    <h1>Heading one</h1>
    <p>
      Body text with a <a href="/docs">link</a>, <strong>strong</strong>, <b>bold</b>,{' '}
      <em>emphasis</em>, <mark>marked</mark>, <code>inline code</code>, <kbd>Ctrl</kbd>,{' '}
      <small>small</small>, H<sub>2</sub>O and x<sup>2</sup>.
    </p>
    <h2>Heading two</h2>
    <h3>Heading three</h3>
    <h4>Heading four</h4>
    <h5>Heading five</h5>
    <h6>Heading six</h6>
    <ul>
      <li>
        One
        <ol>
          <li>
            Two
            <ul>
              <li>Three</li>
            </ul>
          </li>
        </ol>
      </li>
      <li>Another</li>
    </ul>
    <ol type="a">
      <li>Lettered</li>
    </ol>
    <table>
      <caption>Release dates</caption>
      <thead>
        <tr>
          <th scope="col">Version</th>
          <th scope="col">Date</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">1.0</th>
          <td>2026</td>
        </tr>
      </tbody>
    </table>
    <pre tabIndex={0}>
      <code>const answer = 42;</code>
    </pre>
    <figure>
      <img alt="A diagram of the cascade" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <figcaption>The cascade</figcaption>
    </figure>
    <blockquote>
      <p>A quotation.</p>
    </blockquote>
    <dl>
      <dt>Term</dt>
      <dd>Definition</dd>
    </dl>
    <hr />
    <p>
      <a href="/end">Last link</a>
    </p>
  </>
);

describe('Prose a11y', { timeout: 20_000 }, () => {
  it('has zero axe violations over every element it styles', async () => {
    const { container } = render(<Prose>{gallery}</Prose>);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(combos)('has zero axe violations with size="%s" measure="%s"', async (size, measure) => {
    const { container } = render(
      <Prose size={size} measure={measure}>
        {gallery}
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['article', 'section'] as const)(
    'has zero axe violations with as="%s" (given an accessible name for the region landmark)',
    async (as) => {
      const { container } = render(
        <Prose as={as} aria-label="Release notes">
          {gallery}
        </Prose>,
      );
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('has zero axe violations with asChild onto an article', async () => {
    const { container } = render(
      <Prose asChild>
        <article>{gallery}</article>
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with a data-prose-ignore island holding its own markup', async () => {
    const { container } = render(
      <Prose>
        <h2>Before</h2>
        <div data-prose-ignore="">
          <p>
            A <a href="/unstyled">link</a> the container does not style.
          </p>
        </div>
        <p>After</p>
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations with a Prose nested directly in another Prose, and with Panux components inside', async () => {
    const { container } = render(
      <Prose size="lg">
        <h2>Outer</h2>
        <Prose size="md" measure="narrow">
          <h3>Inner</h3>
          <p>Inner text</p>
        </Prose>
        <Blockquote.Root>
          <Blockquote.Content>Stay hungry.</Blockquote.Content>
          <Blockquote.Caption>Stewart Brand</Blockquote.Caption>
        </Blockquote.Root>
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  // Sanity: the harness above is not vacuous. Prose does not make content
  // accessible, so an image without alt text inside it must still be reported.
  it('reports an image without alt text inside Prose (the gallery assertions can fail)', async () => {
    const { container } = render(
      <Prose>
        <p>
          <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
        </p>
      </Prose>,
    );
    const results = await axe(container);
    expect(results.violations.map((violation) => violation.id)).toContain('image-alt');
  });
});

// ---------------------------------------------------------------------------
// Independent test review: gap tests.
// ---------------------------------------------------------------------------

describe('Prose a11y: composition and direction', { timeout: 20_000 }, () => {
  it('has zero axe violations with Heading, Text, Link and Code placed among the raw elements', async () => {
    const { container } = render(
      <Prose>
        <Heading level={1}>Panux heading</Heading>
        <Text as="p">
          Panux text with a <Link href="/docs">Panux link</Link> and <Code>code</Code>.
        </Text>
        <h2>Raw heading</h2>
        <p>
          Raw paragraph with a <a href="/raw">raw link</a>.
        </p>
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has zero axe violations over the whole gallery with dir="rtl"', async () => {
    const { container } = render(
      <Prose dir="rtl" lang="ar">
        {gallery}
      </Prose>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('reports a link without an accessible name (the harness fails on structure, not only on images)', async () => {
    const { container } = render(
      <Prose>
        <p>
          <a href="/x"></a>
        </p>
      </Prose>,
    );
    const ids = (await axe(container)).violations.map((violation) => violation.id);
    expect(ids).toEqual(expect.arrayContaining(['link-name']));
  });
});
