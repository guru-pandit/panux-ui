// @vitest-environment node
//
// Runs under the real Node environment with no DOM, the way a React Server Component
// render does (see Kbd.ssr.test.tsx for what this does and does not cover). The point
// that matters most for Tag: the remove button attaches NO click handler unless the
// caller passes a callback, so it renders as plain markup and the entry needs no
// `'use client'`.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tag } from './Tag';

describe('Tag server rendering without a DOM (node environment)', () => {
  it('has no window or document in this environment (so the test is not vacuous)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders every part to a string with the data markers and no handler', () => {
    const html = renderToString(
      <Tag.Group aria-label="Filters">
        <Tag.Root variant="solid" colorScheme="accent" size="lg" radius="full">
          <Tag.Label>Design</Tag.Label>
          <Tag.RemoveButton label="Remove Design" />
        </Tag.Root>
      </Tag.Group>,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('data-panux-tag-group=""');
    expect(html).toContain('data-panux-tag-remove=""');
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Remove Design"');
    expect(html).toContain('data-panux-close-glyph');
    expect(html).not.toContain('onclick');
  });

  it('renders the disabled and asChild forms', () => {
    const disabled = renderToString(<Tag.RemoveButton label="r" disabled />);
    expect(disabled).toContain('disabled=""');
    expect(disabled).toContain('data-disabled=""');
    const link = renderToString(
      <Tag.Root asChild>
        <a href="/x">x</a>
      </Tag.Root>,
    );
    expect(link).toMatch(/^<a [^>]*href="\/x"/);
  });
});
