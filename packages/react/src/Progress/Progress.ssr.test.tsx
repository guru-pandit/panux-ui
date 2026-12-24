// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component render does (see
// Kbd.ssr.test.tsx for what this does and does not cover). The point that matters most for Progress is the
// naming spike (OQ-FB1-7): the Root calls `useId` and injects the id into a direct Label with `cloneElement`,
// which is server-safe, so the entry needs no `'use client'`.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Progress } from './Progress';

const labelled = (value: number | null) => (
  <Progress.Root value={value}>
    <Progress.Label>Uploading</Progress.Label>
    <Progress.ValueText />
    <Progress.Track>
      <Progress.Indicator />
    </Progress.Track>
  </Progress.Root>
);

describe('Progress server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders every part with the ARIA range, the inline fraction and the value text', () => {
    const html = renderToString(labelled(40));
    expect(html).toMatch(/^<div [^>]*role="progressbar"/);
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="100"');
    expect(html).toContain('aria-valuenow="40"');
    expect(html).toContain('aria-valuetext="40%"');
    expect(html).toContain('--panux-progress-value:0.4');
    expect(html).toContain('>40%</span>');
    expect(html).not.toContain('data-indeterminate');
  });

  it('wires the useId label id on the server: aria-labelledby points at the Label id', () => {
    const html = renderToString(labelled(40));
    const labelledby = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    const id = /<span[^>]* id="([^"]+)"/.exec(html)?.[1];
    expect(labelledby).toBeTruthy();
    expect(id).toBe(labelledby);
  });

  it('is deterministic: two server renders of the same tree are identical, and two bars get different ids', () => {
    expect(renderToString(labelled(40))).toBe(renderToString(labelled(40)));
    const two = renderToString(
      <>
        {labelled(1)}
        {labelled(2)}
      </>,
    );
    const ids = Array.from(two.matchAll(/aria-labelledby="([^"]+)"/g), (m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('renders the indeterminate bar and the asChild form', () => {
    const html = renderToString(labelled(null));
    expect(html).toContain('data-indeterminate=""');
    expect(html).not.toContain('aria-valuenow');
    const child = renderToString(
      <Progress.Root asChild value={100} aria-label="x">
        <section />
      </Progress.Root>,
    );
    expect(child).toMatch(/^<section /);
    expect(child).toContain('data-complete=""');
  });
});
