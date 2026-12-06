// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SwitchControl, SwitchInput, SwitchLabel, SwitchRoot, SwitchThumb } from './Switch';

describe('Switch on the server (no window, no document)', () => {
  it('renders without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(
      createElement(
        SwitchRoot,
        {
          defaultChecked: true,
          name: 'wifi',
          onAction: () => Promise.resolve(),
          pendingLabel: 'Saving',
        },
        createElement(SwitchInput, null),
        createElement(SwitchControl, null, createElement(SwitchThumb, null)),
        createElement(SwitchLabel, null, 'Wi-Fi'),
      ),
    );
    expect(html).toContain('role="switch"');
    expect(html).toMatch(/<input[^>]*checked=""/);
    expect(html).toContain('data-state="idle"');
    expect(html).toContain('data-checked=""');
    expect(html).toMatch(/<label[^>]*for="/);
  });
});
