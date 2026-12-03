import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FieldAsChildExample } from './FieldDemos';

// `Example` renders its Code tab through Shiki; mock it as the other demo tests do.
vi.mock('../../lib/highlight', () => ({
  highlightCode: vi.fn(async (code: string) => `<pre><code>${code}</code></pre>`),
}));

/**
 * F1b-1 (carry-forward C1). `Field.Label asChild` onto a non-label element names the control only
 * after hydration, so the page's As Child demo must not rely on it: the server HTML (what WebKit
 * paints before it hydrates, and what a page without JavaScript keeps) must already name every
 * control in the demo. jsdom runs no axe `label` rule over server HTML, so it is pinned here.
 */
function serverHtml() {
  const container = document.createElement('div');
  container.innerHTML = renderToString(<FieldAsChildExample />);
  return container;
}

describe('FieldAsChildExample in the server HTML', () => {
  it('names every control without JavaScript', () => {
    const container = serverHtml();
    const inputs = [...container.querySelectorAll('input')];
    expect(inputs).toHaveLength(3);
    for (const input of inputs) {
      const byFor = input.id !== '' && container.querySelector(`label[for="${input.id}"]`);
      const labelledBy = input.getAttribute('aria-labelledby');
      const byLabelledBy = labelledBy
        ? labelledBy.split(' ').every((id) => container.querySelector(`[id="${id}"]`))
        : false;
      expect(Boolean(byFor) || byLabelledBy).toBe(true);
    }
  });

  it('shows the explicit aria-labelledby on the control of the non-label case', () => {
    const container = serverHtml();
    const named = [...container.querySelectorAll('input[aria-labelledby]')];
    expect(named).toHaveLength(1);
    const target = container.querySelector(`[id="${named[0]!.getAttribute('aria-labelledby')}"]`);
    expect(target?.tagName).toBe('SPAN');
    expect(target?.textContent).toBe('Display name');
  });

  it('no demo relies on Field.Label asChild onto a non-label (it would be unnamed in the server HTML)', () => {
    const container = serverHtml();
    // Every Field.Label of the demo is a real <label>.
    expect(container.querySelectorAll('label')).toHaveLength(2);
  });
});
