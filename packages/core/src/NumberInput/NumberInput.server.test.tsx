// @vitest-environment node
import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput';

function tree(props: Record<string, unknown> = {}) {
  return createElement(
    NumberInputRoot,
    { name: 'qty', defaultValue: 12.5, step: 0.5, min: 0, max: 100, ...props },
    createElement(NumberInputInput, { 'aria-label': 'Quantity' }),
    createElement(NumberInputIncrement, null),
    createElement(NumberInputDecrement, null),
  );
}

// The entry is a client entry (its directive is pinned by scripts/verify-build.test.ts). This file proves the
// part of the contract that still applies when it is rendered on a server: no window, no document, no
// browser language, no timer at render, and the same markup every time.
describe('NumberInput on the server (no window, no document)', () => {
  it('renders without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(tree());
    expect(html).toContain('role="spinbutton"');
    expect(html).toContain('value="12.5"');
    expect(html).toContain('type="hidden"');
    expect(html).toContain('name="qty"');
  });

  it('renders the formatted text for the locale that was passed and the canonical value in the hidden input', () => {
    const html = renderToStaticMarkup(tree({ locale: 'de-DE', defaultValue: 1234.5, step: 0.1, max: 9999 }));
    const expected = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 }).format(1234.5);
    expect(html).toContain(`value="${expected}"`);
    expect(html).toMatch(/type="hidden"[^>]*value="1234.5"|value="1234.5"[^>]*type="hidden"/);
  });

  it('renders nothing that depends on time or randomness: two renders are identical', () => {
    expect(renderToString(tree())).toBe(renderToString(tree()));
  });

  it('renders an empty field with no aria-valuenow', () => {
    const html = renderToString(tree({ defaultValue: undefined }));
    expect(html).not.toContain('aria-valuenow');
  });

  it('does not leak the consumer-only state: no event handler or function reaches the markup', () => {
    const html = renderToString(tree());
    expect(html).not.toMatch(/function|=>|onChange|onKeyDown/);
  });
});
