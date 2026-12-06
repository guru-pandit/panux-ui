// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
} from './RadioGroup';

describe('RadioGroup on the server (no window, no document)', () => {
  it('renders a group without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(
      createElement(
        RadioGroup,
        { name: 'size', defaultValue: 'a', required: true, 'aria-label': 'Size' },
        createElement(
          RadioItem,
          { value: 'a' },
          createElement(RadioInput, null),
          createElement(RadioControl, null, createElement(RadioIndicator, null)),
          createElement(RadioLabel, null, 'A'),
        ),
      ),
    );
    expect(html).toContain('role="radiogroup"');
    expect(html).toMatch(/<input[^>]*type="radio"/);
    expect(html).toMatch(/<input[^>]*checked=""/);
    expect(html).toMatch(/<input[^>]*required=""/);
    expect(html).toContain('data-checked=""');
    expect(html).toMatch(/<label[^>]*for="/);
  });
});
