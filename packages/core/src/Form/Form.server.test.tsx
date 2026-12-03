// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FieldControl, FieldError, FieldLabel, FieldRoot } from '../Field/Field';
import { FormRoot } from './Form';

describe('Form on the server (no window, no document)', () => {
  it('renders both arms without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const field = createElement(
      FieldRoot,
      { required: true },
      createElement(FieldLabel, null, 'Email'),
      createElement(FieldError, null),
      createElement(FieldControl, { name: 'email' }),
    );
    const onAction = renderToString(createElement(FormRoot, { onAction: () => {} }, field));
    expect(onAction).toMatch(/novalidate/i);
    expect(onAction).toContain('data-state="idle"');
    const action = renderToString(createElement(FormRoot, { action: '/x' }, field));
    expect(action).not.toMatch(/novalidate/i);
    expect(action).toContain('action="/x"');
  });
});
