// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component
// render does (see Kbd.ssr.test.tsx for what this does and does not cover).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Spinner } from './Spinner';

describe('Spinner server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders a decorative span with the recipe class and aria-hidden', () => {
    const html = renderToString(<Spinner size="lg" />);
    expect(html).toMatch(/^<span [^>]*class="[^"]+"/);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role=');
  });

  it('renders a labelled spinner as a progressbar and the asChild form', () => {
    const labelled = renderToString(<Spinner label="Loading" />);
    expect(labelled).toContain('role="progressbar"');
    expect(labelled).toContain('aria-label="Loading"');
    expect(labelled).not.toContain('aria-hidden');
    expect(labelled).not.toContain('role="status"');
    const child = renderToString(
      <Spinner asChild label="Go">
        <div />
      </Spinner>,
    );
    expect(child).toMatch(/^<div /);
    expect(child).toContain('aria-label="Go"');
  });
});
