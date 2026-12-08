import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Switch } from './Switch';
import { switchRecipe } from './Switch.css';

describe('Switch server render', () => {
  const ui = (checked?: boolean) => (
    <Switch.Root defaultChecked={checked}>
      <Switch.Input />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>Alerts</Switch.Label>
    </Switch.Root>
  );

  it('renders on the server with its class, the label for, the glyph and no hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(ui());
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain(switchRecipe());
    expect(markup).toContain('role="switch"');
    const id = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`id="${id}"`);
    expect(markup).toContain('data-panux-toggle-glyph="check"');
  });

  it('puts data-state idle and the checked presence attribute in the server HTML', () => {
    const on = renderToString(ui(true));
    expect(on).toContain('data-checked=""');
    expect(on).toContain('data-state="idle"');
    expect(on).toMatch(/<input[^>]* checked=""/);
    expect(renderToString(ui(false))).not.toContain('data-checked');
  });

  it('puts the Field label for in the server HTML, matching the input id', () => {
    const markup = renderToString(
      <Field.Root>
        <Field.Label>Notify</Field.Label>
        <Switch.Root>
          <Switch.Input />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Root>
      </Field.Root>,
    );
    const id = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`id="${id}"`);
  });
});
