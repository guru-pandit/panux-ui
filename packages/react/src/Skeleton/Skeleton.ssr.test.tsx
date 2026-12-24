// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component
// render does (see Kbd.ssr.test.tsx for what this does and does not cover).
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton';

describe('Skeleton server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders a loading span with the recipe class, aria-hidden, inert and data-loading', () => {
    const html = renderToString(<Skeleton variant="circle" />);
    expect(html).toMatch(/^<span [^>]*class="[^"]+"/);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('inert=""');
    expect(html).toContain('data-loading=""');
  });

  it('renders a loaded skeleton plainly and the asChild form', () => {
    const loaded = renderToString(<Skeleton loading={false}>Hi</Skeleton>);
    expect(loaded).not.toContain('aria-hidden');
    expect(loaded).not.toContain('inert');
    expect(loaded).not.toContain('data-loading');
    const child = renderToString(
      <Skeleton asChild>
        <div />
      </Skeleton>,
    );
    expect(child).toMatch(/^<div /);
    expect(child).toContain('data-loading=""');
  });
});
