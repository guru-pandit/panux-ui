// @vitest-environment node
//
// The other Blockquote tests run under jsdom, where `window` and `document`
// exist, so a module-scope browser-global access in Blockquote.tsx (or its
// recipes) could not fail them. This file runs under the real Node environment
// with no DOM at all, the way a React Server Component render does, so it can.
// It does NOT cover Server Component loading or refs: react-dom/server (Fizz)
// runs hooks and ignores refs. That is pinned by the RSC guard family in
// .claude/context/testing-strategy.md (packages/react/scripts/verify-rsc-import-graph.test.ts
// and the docs `next build`).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Blockquote } from './Blockquote';

describe('Blockquote server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('imports and renders figure > blockquote + figcaption to a string with the recipe classes', () => {
    const html = renderToStaticMarkup(
      <Blockquote.Root variant="subtle" colorScheme="danger" size="lg">
        <Blockquote.Content cite="https://example.com/source">Stay hungry.</Blockquote.Content>
        <Blockquote.Caption>Stewart Brand</Blockquote.Caption>
      </Blockquote.Root>,
    );
    expect(html).toMatch(/^<figure class="[^"]+">/);
    expect(html).toContain('<blockquote class="');
    expect(html).toContain('cite="https://example.com/source"');
    expect(html).toContain('<figcaption class="');
    expect(html).toContain('Stay hungry.');
  });

  it('renders every part with asChild without a DOM', () => {
    const html = renderToStaticMarkup(
      <Blockquote.Root asChild>
        <section>
          <Blockquote.Content asChild>
            <q>x</q>
          </Blockquote.Content>
          <Blockquote.Caption asChild>
            <p>y</p>
          </Blockquote.Caption>
        </section>
      </Blockquote.Root>,
    );
    expect(html).toMatch(/^<section class="[^"]+">/);
    expect(html).toContain('<q class="');
    expect(html).toContain('<p class="');
  });
});
