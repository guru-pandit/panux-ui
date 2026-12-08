import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Radio } from './Radio';
import { radioRecipe } from './Radio.css';

describe('Radio server render', () => {
  const ui = (defaultValue?: string) => (
    <Radio.Group name="plan" aria-label="Plan" defaultValue={defaultValue}>
      {['a', 'b'].map((value) => (
        <Radio.Item key={value} value={value}>
          <Radio.Input />
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Label>{value}</Radio.Label>
        </Radio.Item>
      ))}
    </Radio.Group>
  );

  it('renders on the server with its class, the label for, the dot and no hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(ui());
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain('role="radiogroup"');
    expect(markup).toContain('data-orientation="vertical"');
    expect(markup).toContain(radioRecipe());
    const id = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`id="${id}"`);
    expect(markup).toContain('data-panux-toggle-glyph="dot"');
  });

  it('puts the selected presence attribute and the native checked in the server HTML', () => {
    const markup = renderToString(ui('b'));
    expect(markup).toContain('data-checked=""');
    expect(markup).toMatch(/<input[^>]* checked=""/);
    expect(renderToString(ui())).not.toContain('data-checked');
  });

  it('puts the Field label in the server HTML as the group name through aria-labelledby', () => {
    const markup = renderToString(
      <Field.Root>
        <Field.Label>Plan</Field.Label>
        <Radio.Group name="plan">
          <Radio.Item value="a">
            <Radio.Input aria-label="a" />
          </Radio.Item>
        </Radio.Group>
      </Field.Root>,
    );
    const labelId = /<label[^>]* id="([^"]+)"/.exec(markup)?.[1];
    expect(labelId).toBeTruthy();
    expect(markup).toContain(`aria-labelledby="${labelId}"`);
  });
});
