import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Checkbox } from './Checkbox';
import { checkboxRecipe } from './Checkbox.css';

describe('Checkbox server render', () => {
  const ui = (checked?: boolean | 'indeterminate') => (
    <Checkbox.Root defaultChecked={checked}>
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>Terms</Checkbox.Label>
    </Checkbox.Root>
  );

  it('renders on the server with its class, the label for, both glyphs and no hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(ui());
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain(checkboxRecipe());
    expect(markup).toMatch(/<label[^>]* for="([^"]+)"/);
    const id = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    expect(markup).toContain(`id="${id}"`);
    expect(markup).toContain('data-panux-toggle-glyph="check"');
    expect(markup).toContain('data-panux-toggle-glyph="dash"');
  });

  it('puts the checked and indeterminate presence attributes in the server HTML', () => {
    expect(renderToString(ui(true))).toContain('data-checked=""');
    expect(renderToString(ui(true))).toMatch(/<input[^>]* checked=""/);
    const mixed = renderToString(ui('indeterminate'));
    expect(mixed).toContain('data-indeterminate=""');
    expect(mixed).not.toContain('data-checked');
  });

  it('puts the Field label for in the server HTML, matching the input id', () => {
    const markup = renderToString(
      <Field.Root>
        <Field.Label>Notify</Field.Label>
        <Checkbox.Root>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
        </Checkbox.Root>
      </Field.Root>,
    );
    const id = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`id="${id}"`);
  });

  it('renders a group with its role and orientation', () => {
    const markup = renderToString(
      <Checkbox.Group aria-label="G" name="g" defaultValue={['a']}>
        <Checkbox.Root value="a">
          <Checkbox.Input aria-label="a" />
        </Checkbox.Root>
      </Checkbox.Group>,
    );
    expect(markup).toContain('role="group"');
    expect(markup).toContain('data-orientation="vertical"');
    expect(markup).toContain('data-checked=""');
  });
});
