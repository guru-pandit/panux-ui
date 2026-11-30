import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Input } from '../Input/Input';
import { Field } from './Field';
import { fieldRecipe } from './Field.css';

const PLACEMENTS = ['stacked', 'floating', 'inline', 'inside'] as const;

describe('Field server render', () => {
  it.each(PLACEMENTS)(
    'renders %s with the parts, the placement attribute and its class, without a hooks, window or document error',
    (labelPlacement) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const markup = renderToString(
        <Field.Root labelPlacement={labelPlacement}>
          <Field.Label>Email</Field.Label>
          <Input />
          <Field.Description>We never share it</Field.Description>
        </Field.Root>,
      );
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
      expect(markup).toContain(`data-label-placement="${labelPlacement}"`);
      expect(markup).toContain(fieldRecipe({ labelPlacement }));
      expect(markup).toContain('We never share it');
    },
  );

  it('always emits data-label-placement, stacked by default', () => {
    expect(renderToStaticMarkup(<Field.Root />)).toContain('data-label-placement="stacked"');
  });

  it('puts the label for in the server HTML, matching the control id', () => {
    const markup = renderToStaticMarkup(
      <Field.Root>
        <Field.Label>Email</Field.Label>
        <Input />
      </Field.Root>,
    );
    const forId = /<label[^>]* for="([^"]+)"/.exec(markup)?.[1];
    const inputId = /<input[^>]* id="([^"]+)"/.exec(markup)?.[1];
    expect(forId).toBeTruthy();
    expect(forId).toBe(inputId);
  });

  it('has no aria-describedby on the control on the server (a documented gap: the description registers after hydration)', () => {
    const markup = renderToStaticMarkup(
      <Field.Root>
        <Field.Label>Email</Field.Label>
        <Input />
        <Field.Description>Help</Field.Description>
      </Field.Root>,
    );
    expect(markup).toContain('Help');
    expect(markup).not.toContain('aria-describedby');
  });

  it('renders the required marker as an aria-hidden span, and the state attributes on the server', () => {
    const markup = renderToStaticMarkup(
      <Field.Root required disabled readOnly invalid>
        <Field.Label>Email</Field.Label>
        <Input />
      </Field.Root>,
    );
    expect(markup).toMatch(/<span aria-hidden="true" class="[^"]+">\*<\/span>/);
    for (const attribute of [
      'data-required=""',
      'data-disabled=""',
      'data-readonly=""',
      'data-invalid=""',
    ]) {
      expect(markup).toContain(attribute);
    }
  });

  it('renders the label text span, and leaves out the marker for requiredIndicator={null}', () => {
    expect(
      renderToStaticMarkup(
        <Field.Root>
          <Field.Label requiredIndicator={null}>Email</Field.Label>
        </Field.Root>,
      ),
    ).not.toContain('aria-hidden');
  });

  it('renders no error part while valid', () => {
    const markup = renderToStaticMarkup(
      <Field.Root>
        <Field.Error>Bad</Field.Error>
      </Field.Root>,
    );
    expect(markup).not.toContain('Bad');
  });

  it('renders the error part when invalid, with no react-added children', () => {
    const markup = renderToStaticMarkup(
      <Field.Root invalid>
        <Field.Error>Bad</Field.Error>
      </Field.Root>,
    );
    expect(markup).toMatch(/<div [^>]*>Bad<\/div>/);
  });

  it('has no "use client" directive in any source file of the part', () => {
    for (const file of ['Field.tsx', 'Field.css.ts']) {
      const source = readFileSync(resolve(__dirname, file), 'utf8');
      expect(source.trimStart()).not.toMatch(/^['"]use client['"]/);
    }
  });
});
