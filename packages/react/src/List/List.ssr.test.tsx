// @vitest-environment node
//
// The other List tests run under jsdom, where `window` and `document` exist, so a
// module-scope browser-global access in List.tsx (or its recipes) could not fail them.
// This file runs under the real Node environment with no DOM, the way a React Server
// Component render does. It does NOT cover Server Component loading or refs:
// react-dom/server (Fizz) runs hooks and ignores refs. That is pinned by the RSC guard
// family (packages/react/scripts/verify-rsc-import-graph.test.ts and the docs
// `next build`).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { List } from './List';

describe('List server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders a ul with items and an aria-hidden indicator to a string', () => {
    const html = renderToString(
      <List.Root variant="divided" size="lg" marker="none">
        <List.Item>
          <List.Indicator>v</List.Indicator>
          One
        </List.Item>
      </List.Root>,
    );
    expect(html).toMatch(/^<ul role="list" class="[^"]+">/);
    expect(html).toMatch(
      /<li class="[^"]+"><span aria-hidden="true" class="[^"]+">v<\/span>One<\/li>/,
    );
  });

  it('renders an ordered list with start and reversed without a DOM', () => {
    const html = renderToString(
      <List.Root ordered start={4} reversed>
        <List.Item>x</List.Item>
      </List.Root>,
    );
    expect(html).toMatch(/^<ol class="[^"]+" start="4" reversed="">/);
  });

  it('renders with asChild on every part without a DOM', () => {
    const html = renderToString(
      <List.Root asChild>
        <ol>
          <List.Item asChild>
            <li>
              <List.Indicator asChild>
                <b>i</b>
              </List.Indicator>
            </li>
          </List.Item>
        </ol>
      </List.Root>,
    );
    expect(html).toMatch(
      /^<ol class="[^"]+"><li class="[^"]+"><b aria-hidden="true" class="[^"]+">i<\/b><\/li><\/ol>$/,
    );
  });
});
