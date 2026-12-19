// @vitest-environment node
//
// The other Kbd tests run under jsdom, where `window` and `document` exist, so a
// module-scope browser-global access in Kbd.tsx (or its recipe) could not fail them.
// This file runs under the real Node environment with no DOM, the way a React Server
// Component render does. It does NOT cover Server Component loading or refs:
// react-dom/server (Fizz) runs hooks and ignores refs. That is pinned by the RSC guard
// family (packages/react/scripts/verify-rsc-import-graph.test.ts and the docs
// `next build`).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Kbd } from './Kbd';

describe('Kbd server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders a kbd element with the recipe class to a string', () => {
    const html = renderToString(
      <Kbd variant="outline" size="lg">
        Ctrl
      </Kbd>,
    );
    expect(html).toMatch(/^<kbd class="[^"]+">Ctrl<\/kbd>$/);
  });

  it('renders the label expansion without a DOM', () => {
    const html = renderToString(<Kbd label="Command">⌘</Kbd>);
    expect(html).toContain('<span aria-hidden="true">⌘</span>');
    expect(html).toContain('>Command</span>');
    expect(html).not.toContain('aria-label');
  });

  it('renders with asChild, with and without a label, without a DOM', () => {
    const plain = renderToString(
      <Kbd asChild>
        <span>Tab</span>
      </Kbd>,
    );
    expect(plain).toMatch(/^<span class="[^"]+">Tab<\/span>$/);
    const labelled = renderToString(
      <Kbd asChild label="Enter">
        <kbd>↵</kbd>
      </Kbd>,
    );
    expect(labelled).toMatch(/^<kbd class="[^"]+"><span aria-hidden="true">↵<\/span>/);
    expect(labelled).toContain('>Enter</span>');
  });
});
