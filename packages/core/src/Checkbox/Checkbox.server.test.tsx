// @vitest-environment node
import { createElement, Fragment } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CheckboxControl,
  CheckboxGroup,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
} from './Checkbox';

describe('Checkbox on the server (no window, no document)', () => {
  it('renders a checkbox and a group without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(
      createElement(
        Fragment,
        null,
        createElement(
          CheckboxGroup,
          { name: 'g', defaultValue: ['a'], 'aria-label': 'Group' },
          createElement(
            CheckboxRoot,
            { value: 'a' },
            createElement(CheckboxInput, null),
            createElement(CheckboxControl, null, createElement(CheckboxIndicator, null)),
            createElement(CheckboxLabel, null, 'A'),
          ),
        ),
        createElement(
          CheckboxRoot,
          { checked: 'indeterminate', onCheckedChange: () => {}, required: true },
          createElement(CheckboxInput, { 'aria-label': 'Solo' }),
        ),
      ),
    );
    expect(html).toContain('role="group"');
    expect(html).toMatch(
      /<input[^>]*type="checkbox"[^>]*checked=""|<input[^>]*checked=""[^>]*type="checkbox"/,
    );
    expect(html).toContain('data-checked=""');
    expect(html).toContain('data-indeterminate=""');
    expect(html).toMatch(/<input[^>]*required=""/);
    expect(html).toMatch(/<label[^>]*for="/);
  });
});
