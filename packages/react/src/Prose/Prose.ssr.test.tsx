// @vitest-environment node
//
// The other Prose tests run under jsdom, where `window` and `document` exist, so
// a module-scope browser-global access in Prose.tsx (or its recipe and
// `globalStyle` calls) could not fail them. This file runs under the real Node
// environment with no DOM at all, the way a React Server Component render does,
// so it can. It does NOT cover Server Component loading or refs: react-dom/server
// (Fizz) runs hooks and ignores refs. That is pinned by the RSC guard family in
// .claude/context/testing-strategy.md (packages/react/scripts/verify-rsc-import-graph.test.ts,
// the test titled "prose is server-importable: it is an entry, carries no "use client", and its only core import is @panux-ui/core/slot" there, and the docs `next build`).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Prose } from './Prose';

describe('Prose server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('imports and renders a div with the recipe classes and its children untouched', () => {
    const html = renderToStaticMarkup(
      <Prose size="lg" measure="narrow">
        <p>Hello</p>
      </Prose>,
    );
    expect(html).toMatch(/^<div class="[^"]+"><p>Hello<\/p><\/div>$/);
    expect(html).not.toMatch(/data-/);
  });

  it('renders as="article" and as="section"', () => {
    expect(renderToStaticMarkup(<Prose as="article">x</Prose>)).toMatch(/^<article class="/);
    expect(renderToStaticMarkup(<Prose as="section">x</Prose>)).toMatch(/^<section class="/);
  });

  it('renders asChild without a DOM and without a wrapper', () => {
    const html = renderToStaticMarkup(
      <Prose asChild>
        <main className="child">x</main>
      </Prose>,
    );
    expect(html).toMatch(/^<main class="[^"]+ child">x<\/main>$/);
  });
});
