// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  FieldControl,
  FieldDescription,
  FieldLabel,
  FieldRoot,
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
} from './Field';

describe('Field on the server (no window, no document)', () => {
  it('renders a Field and a Fieldset without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(
      createElement(
        FieldsetRoot,
        { disabled: true, invalid: true },
        createElement(FieldsetLegend, null, 'Group'),
        createElement(FieldsetDescription, null, 'About'),
        createElement(FieldsetError, null, 'Group error'),
        createElement(
          FieldRoot,
          { required: true },
          createElement(FieldLabel, null, 'Email'),
          createElement(FieldDescription, null, 'Help'),
          createElement(FieldControl, null),
        ),
      ),
    );
    expect(html).toContain('<fieldset');
    expect(html).toContain('data-invalid=""');
    expect(html).toContain('Group error');
    expect(html).toMatch(/<label[^>]*for="/);
    expect(html).toMatch(/<input[^>]*required=""/);
    expect(html).toMatch(/<input[^>]*disabled=""/);
  });
});
