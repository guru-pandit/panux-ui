// @vitest-environment node
//
// The other Card tests run under jsdom, where `window` and `document` exist, so a
// module-scope browser-global access in Card.tsx (or its recipes) could not fail them.
// This file runs under the real Node environment with no DOM, the way a React Server
// Component render does. It does NOT cover Server Component loading or refs:
// react-dom/server (Fizz) runs hooks and ignores refs. That is pinned by the RSC guard
// family (packages/react/scripts/verify-rsc-import-graph.test.ts and the docs
// `next build`).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Card } from './Card';

describe('Card server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders every part to a string, with data-interactive only when interactive', () => {
    const html = renderToString(
      <Card.Root interactive variant="elevated" size="lg" radius="full">
        <Card.Header>
          <Card.Title>
            <a href="/x">T</a>
          </Card.Title>
          <Card.Description>D</Card.Description>
        </Card.Header>
        <Card.Body>B</Card.Body>
        <Card.Footer>F</Card.Footer>
      </Card.Root>,
    );
    expect(html).toMatch(
      /^<div data-interactive="" class="[^"]+"><div class="[^"]+"><h3 class="[^"]+"><a href="\/x">T<\/a><\/h3><p class="[^"]+">D<\/p><\/div><div class="[^"]+">B<\/div><div class="[^"]+">F<\/div><\/div>$/,
    );
  });

  it('renders the default root without a data attribute', () => {
    expect(renderToString(<Card.Root />)).toMatch(/^<div class="[^"]+"><\/div>$/);
  });

  it('renders with asChild on every part without a DOM', () => {
    const html = renderToString(
      <Card.Root asChild>
        <article>
          <Card.Header asChild>
            <header>
              <Card.Title asChild>
                <h2>T</h2>
              </Card.Title>
            </header>
          </Card.Header>
        </article>
      </Card.Root>,
    );
    expect(html).toMatch(
      /^<article class="[^"]+"><header class="[^"]+"><h2 class="[^"]+">T<\/h2><\/header><\/article>$/,
    );
  });
});
