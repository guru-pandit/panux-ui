// @vitest-environment node
import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  SelectContent,
  SelectGroup,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from './Select';

function tree(props: Record<string, unknown> = {}) {
  return createElement(
    SelectRoot,
    { name: 'fruit', defaultValue: 'banana', ...props },
    createElement(
      SelectTrigger,
      { 'aria-label': 'Fruit' },
      createElement(SelectValue, { placeholder: 'Pick' }, 'Banana'),
      createElement(SelectIcon, null, 'v'),
    ),
    createElement(
      SelectContent,
      null,
      createElement(
        SelectViewport,
        null,
        createElement(
          SelectGroup,
          null,
          createElement(SelectLabel, null, 'Fruit'),
          createElement(
            SelectItem,
            { value: 'banana' },
            createElement(SelectItemText, null, 'Banana'),
            createElement(SelectItemIndicator, null, 'x'),
          ),
        ),
        createElement(SelectSeparator, null),
      ),
    ),
  );
}

// The entry is a client entry (its directive is pinned by scripts/verify-build.test.ts). This file proves the part
// of the contract that still applies when it is rendered on a server: no window, no document, no timer at render,
// no portal or list markup, and the same markup every time.
describe('Select on the server (no window, no document)', () => {
  it('renders without touching window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    const html = renderToString(tree());
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('Banana');
  });

  it('renders the hidden select with the empty option and the value, and no list', () => {
    const html = renderToStaticMarkup(tree());
    expect(html).toMatch(/<select[^>]*name="fruit"/);
    expect(html).toContain('<option value=""></option>');
    expect(html).toContain('<option value="banana"');
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('role="option"');
    expect(html).not.toContain('role="group"');
  });

  it('writes no id reference', () => {
    expect(renderToString(tree({ defaultOpen: true }))).not.toMatch(/aria-controls|aria-activedescendant|aria-labelledby/);
  });

  it('renders the same HTML every time', () => {
    expect(renderToString(tree())).toBe(renderToString(tree()));
  });

  it('renders with every flag set', () => {
    const html = renderToString(tree({ disabled: true, required: true, readOnly: true, invalid: true }));
    expect(html).toContain('data-disabled');
    expect(html).toContain('data-required');
    expect(html).toContain('data-invalid');
    expect(html).toContain('data-readonly');
  });
});
