import { FieldDescription, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NativeSelect } from './NativeSelect';
import { nativeSelectRecipe } from './NativeSelect.css';

describe('NativeSelect server render', () => {
  it('renders a plain select with its options, no hooks, window or document error, and its recipe classes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <NativeSelect aria-label="Country" variant="subtle">
        <option value="de">Germany</option>
      </NativeSelect>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<select [^>]*>.*<\/select>$/);
    expect(markup).toContain('aria-label="Country"');
    expect(markup).toContain(`class="${nativeSelectRecipe({ variant: 'subtle' })}"`);
    expect(markup).toContain('<option value="de">Germany</option>');
  });

  it('renders the internal hook and the placeholder option, and no placeholder attribute', () => {
    const markup = renderToStaticMarkup(
      <NativeSelect aria-label="x" variant="subtle" size="lg" colorScheme="danger" placeholder="Choose">
        <option value="a">A</option>
      </NativeSelect>,
    );
    expect(markup).toContain('data-panux-control="select subtle lg danger"');
    expect(markup).toContain('<option value="">Choose</option><option value="a">A</option>');
    expect(markup).not.toContain('placeholder=');
    expect(renderToStaticMarkup(<NativeSelect aria-label="x" />)).toContain(
      'data-panux-control="select outline md accent"',
    );
  });

  it('renders native constraints, the select read-only emulation and the state attributes on the server', () => {
    const markup = renderToStaticMarkup(
      <NativeSelect aria-label="x" required disabled invalid defaultValue="b">
        <option value="a">A</option>
        <option value="b">B</option>
      </NativeSelect>,
    );
    for (const attribute of [
      ' required=""',
      ' disabled=""',
      'aria-invalid="true"',
      'data-invalid=""',
      'data-required=""',
      'data-disabled=""',
    ]) {
      expect(markup).toContain(attribute);
    }
    expect(markup).toContain('<option value="b" selected="">B</option>');
    const readOnly = renderToStaticMarkup(<NativeSelect aria-label="x" readOnly required />);
    expect(readOnly).toContain('aria-readonly="true"');
    expect(readOnly).toContain('data-readonly=""');
    expect(readOnly).not.toContain(' readOnly');
    expect(readOnly).not.toContain(' required=""');
  });

  it('renders inside a Field with the id, label and description wired on the server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <FieldRoot>
        <FieldLabel>Country</FieldLabel>
        <FieldDescription>Where you live</FieldDescription>
        <NativeSelect />
      </FieldRoot>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    const id = /<select[^>]* id="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`for="${id}"`);
  });

  it('renders an asChild select child on the server', () => {
    const markup = renderToStaticMarkup(
      <NativeSelect asChild aria-label="x">
        <select data-from-child="" />
      </NativeSelect>,
    );
    expect(markup).toContain('data-from-child=""');
    expect(markup).toContain(nativeSelectRecipe().split(' ')[0]);
  });

  it('has no "use client" directive: it is a server-safe module', () => {
    const source = readFileSync(resolve(__dirname, 'NativeSelect.tsx'), 'utf8');
    expect(source).not.toMatch(/^\s*['"]use client['"]/m);
    expect(source).not.toMatch(/\buse(State|Effect|Ref|Id|Context|Memo|Callback|LayoutEffect)\(/);
  });

  it('imports only @panux-ui/core/field and the warn helper from core', () => {
    const source = readFileSync(resolve(__dirname, 'NativeSelect.tsx'), 'utf8');
    const core = [...source.matchAll(/from '(@panux-ui\/core[^']*)'/g)].map((match) => match[1]);
    expect(core).toEqual(['@panux-ui/core/field', '@panux-ui/core/warn']);
  });
});
