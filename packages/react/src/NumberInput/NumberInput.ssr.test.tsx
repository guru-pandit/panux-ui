import { FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput';
import { numberInputRecipe } from './NumberInput.css';

describe('NumberInput server render', () => {
  it('renders the parts with no hooks, window or document error, and its recipe classes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <NumberInputRoot defaultValue={4} name="qty">
        <NumberInputInput aria-label="Quantity" variant="subtle" />
        <NumberInputDecrement />
        <NumberInputIncrement />
      </NumberInputRoot>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toContain(`class="${numberInputRecipe({ variant: 'subtle' })}"`);
    expect(markup).toContain('role="spinbutton"');
    expect(markup).toContain('value="4"');
    expect(markup).toContain('<input type="hidden" name="qty" value="4"/>');
    expect((markup.match(/<button/g) ?? []).length).toBe(2);
    // Only the glyph svg is aria-hidden; the buttons are named and reachable.
    expect(markup).not.toMatch(/<button[^>]*aria-hidden/);
    expect(markup).toContain('aria-label="Decrease"');
    expect(markup).toContain('aria-label="Increase"');
    expect(markup).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it('renders the internal hook, the single-space placeholder and the default glyphs', () => {
    const markup = renderToStaticMarkup(
      <NumberInputRoot>
        <NumberInputInput aria-label="x" size="lg" colorScheme="danger" />
        <NumberInputIncrement />
      </NumberInputRoot>,
    );
    expect(markup).toContain('data-panux-control="number-input outline lg danger"');
    expect(markup).toContain('placeholder=" "');
    expect(markup).toContain('d="M4 8H12M8 4V12"');
  });

  it('renders the state attributes and the empty text on the server', () => {
    const markup = renderToStaticMarkup(
      <NumberInputRoot disabled invalid required>
        <NumberInputInput aria-label="x" />
      </NumberInputRoot>,
    );
    for (const attribute of [
      ' disabled=""',
      'aria-invalid="true"',
      'data-invalid=""',
      'data-required=""',
      'data-disabled=""',
    ]) {
      expect(markup).toContain(attribute);
    }
  });

  it('writes the same text for a fixed locale on every render (no browser language)', () => {
    const render = () =>
      renderToStaticMarkup(
        <NumberInputRoot defaultValue={1234.5} locale="de-DE">
          <NumberInputInput aria-label="x" />
        </NumberInputRoot>,
      );
    expect(render()).toBe(render());
    expect(render()).toContain('value="1.234,5"');
  });

  it('wires the Field label on the server', () => {
    const markup = renderToStaticMarkup(
      <FieldRoot>
        <FieldLabel>Quantity</FieldLabel>
        <NumberInputRoot>
          <NumberInputInput />
        </NumberInputRoot>
      </FieldRoot>,
    );
    expect(markup).toMatch(/<label[^>]* for="([^"]+)"/);
  });

  it('has no use-client directive, createContext or browser global in the source', () => {
    const source = readFileSync(resolve(__dirname, 'NumberInput.tsx'), 'utf8');
    expect(source).not.toMatch(/['"]use client['"]/);
    expect(source).not.toContain('createContext');
    expect(source).not.toMatch(/\b(window|document|navigator)\./);
  });
});
