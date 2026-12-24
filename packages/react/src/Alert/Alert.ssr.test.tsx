// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component render does (see
// Kbd.ssr.test.tsx for what this does and does not cover). The point that matters most for Alert: the
// Root hands its status to a direct Icon with cloneElement (no context, no hook) and the close button
// attaches NO click handler unless the caller passes a callback, so the entry needs no `'use client'`.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Alert } from './Alert';

const full = (status: 'info' | 'success' | 'warning' | 'error') => (
  <Alert.Root status={status} variant="solid" size="lg" radius="lg">
    <Alert.Icon />
    <Alert.Title>Heading</Alert.Title>
    <Alert.Description>Body</Alert.Description>
    <Alert.CloseButton label="Dismiss" />
  </Alert.Root>
);

describe('Alert server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders every part with the data markers, the status glyph and no handler or live role', () => {
    const html = renderToString(full('warning'));
    expect(html).toMatch(/^<div [^>]*data-status="warning"/);
    expect(html).toContain('data-panux-alert-icon=""');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('data-panux-status-glyph=""');
    expect(html).toContain('data-panux-alert-close=""');
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Dismiss"');
    expect(html).toContain('data-panux-close-glyph');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('role=');
    expect(html).not.toContain('data-state');
  });

  it('wires each status to its own glyph on the server', () => {
    const glyph = (html: string) =>
      /<svg[^>]*data-panux-status-glyph[^>]*>(.*?)<\/svg>/.exec(html)?.[1];
    const shapes = (['info', 'success', 'warning', 'error'] as const).map((s) =>
      glyph(renderToString(full(s))),
    );
    expect(shapes.every(Boolean)).toBe(true);
    expect(new Set(shapes).size).toBe(4);
  });

  it('is deterministic and forwards an opt-in role', () => {
    expect(renderToString(full('info'))).toBe(renderToString(full('info')));
    const html = renderToString(
      <Alert.Root role="alert" status="error">
        <Alert.Title>Failed</Alert.Title>
      </Alert.Root>,
    );
    expect(html).toContain('role="alert"');
  });

  it('renders the unknown-status fallback and the asChild form', () => {
    const html = renderToString(<Alert.Root status={'loud' as 'info'} />);
    expect(html).toContain('data-status="info"');
    const child = renderToString(
      <Alert.Root asChild status="success">
        <section>
          <Alert.Title asChild>
            <h3>Saved</h3>
          </Alert.Title>
        </section>
      </Alert.Root>,
    );
    expect(child).toMatch(/^<section /);
    expect(child).toContain('data-status="success"');
    expect(child).toContain('<h3');
  });
});
