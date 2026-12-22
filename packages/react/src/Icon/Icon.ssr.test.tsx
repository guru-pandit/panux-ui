// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component
// render does (see Kbd.ssr.test.tsx for what this does and does not cover).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';

describe('Icon server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders a decorative svg with the recipe class and the default attributes', () => {
    const html = renderToString(
      <Icon size="lg">
        <path d="M5 12h14" />
      </Icon>,
    );
    expect(html).toMatch(/^<svg [^>]*class="[^"]+"/);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('stroke-width="1.75"');
  });

  it('renders a labelled, mirrored icon and the asChild form', () => {
    const labelled = renderToString(<Icon label="Next" mirror />);
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain('aria-label="Next"');
    expect(labelled).toContain('data-mirror=""');
    const child = renderToString(
      <Icon asChild label="Go">
        <svg />
      </Icon>,
    );
    expect(child).toMatch(/^<svg /);
    expect(child).toContain('aria-label="Go"');
  });
});
