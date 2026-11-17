// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ActionButton } from './ActionButton';

describe('ActionButton on the server (no window, no document)', () => {
  it('renders without touching window or document, as an idle button', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(
      createElement(ActionButton, { onAction: () => {}, pendingLabel: 'Saving' }, 'Save'),
    );
    expect(html).toContain('<button');
    expect(html).toContain('data-state="idle"');
    expect(html).toContain('>Save</button>');
    expect(html).not.toContain('aria-busy');
    expect(html).not.toContain('aria-disabled');
    expect(html).not.toContain('data-disabled');
  });

  it('server-renders a controlled state and a disabled button', () => {
    const html = renderToString(
      createElement(ActionButton, { state: 'pending', disabled: true }, 'Save'),
    );
    expect(html).toContain('data-state="pending"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('data-disabled=""');
    expect(html).toMatch(/<button[^>]*\sdisabled=""/);
  });
});
