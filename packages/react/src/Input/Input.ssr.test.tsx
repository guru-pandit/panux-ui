import { FieldDescription, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './Input';
import { inputRecipe } from './Input.css';

describe('Input server render', () => {
  it('renders a plain input without a hooks, window or document error, with its recipe classes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(<Input aria-label="Email" type="email" variant="subtle" />);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<input [^>]*\/?>$/);
    expect(markup).toContain('type="email"');
    expect(markup).toContain('aria-label="Email"');
    expect(markup).toContain(`class="${inputRecipe({ variant: 'subtle' })}"`);
  });

  it('renders the internal hook and the single-space placeholder fallback in the server markup', () => {
    const markup = renderToStaticMarkup(
      <Input aria-label="x" variant="subtle" size="lg" colorScheme="danger" />,
    );
    expect(markup).toContain('data-panux-control="input subtle lg danger"');
    expect(markup).toContain('placeholder=" "');
    expect(renderToStaticMarkup(<Input aria-label="x" />)).toContain(
      'data-panux-control="input outline md accent"',
    );
    expect(renderToStaticMarkup(<Input aria-label="x" placeholder="" />)).toContain('placeholder=""');
    expect(renderToStaticMarkup(<Input aria-label="x" placeholder="you@example.com" />)).toContain(
      'placeholder="you@example.com"',
    );
    expect(renderToStaticMarkup(<Input aria-label="x" colorScheme="warning" />)).toContain(
      `class="${inputRecipe({ colorScheme: 'warning' })}"`,
    );
  });

  it('renders native constraints and the state attributes on the server', () => {
    const markup = renderToStaticMarkup(
      <Input aria-label="x" required readOnly disabled invalid defaultValue="seed" />,
    );
    for (const attribute of [
      ' required=""',
      ' readOnly=""',
      ' disabled=""',
      'aria-invalid="true"',
      'data-invalid=""',
      'data-required=""',
      'data-readonly=""',
      'data-disabled=""',
      'value="seed"',
    ]) {
      expect(markup).toContain(attribute);
    }
  });

  it('renders inside a Field with the id, label and description wired on the server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <FieldRoot>
        <FieldLabel>Name</FieldLabel>
        <FieldDescription>Your full name</FieldDescription>
        <Input />
      </FieldRoot>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    const id = /<input[^>]* id="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`for="${id}"`);
    // The description registers in an effect, so aria-describedby is added on the client after hydration, never on the server.
    expect(markup).toMatch(/<div id="[^"]+-description"/);
    expect(markup).not.toMatch(/<input[^>]* aria-describedby=/);
  });

  it('renders an asChild child on the server', () => {
    const markup = renderToStaticMarkup(
      <Input asChild aria-label="x">
        <input data-from-child="" />
      </Input>,
    );
    expect(markup).toContain('data-from-child=""');
    expect(markup).toContain(inputRecipe().split(' ')[0]);
  });

  it('has no "use client" directive: it is a server-safe module', () => {
    const source = readFileSync(resolve(__dirname, 'Input.tsx'), 'utf8');
    expect(source).not.toMatch(/^\s*['"]use client['"]/m);
    expect(source).not.toMatch(/from 'react'.*\buse[A-Z]/s);
  });

  it('imports only @panux-ui/core/field from core, and no hook of its own', () => {
    const source = readFileSync(resolve(__dirname, 'Input.tsx'), 'utf8');
    const core = [...source.matchAll(/from '(@panux-ui\/core[^']*)'/g)].map((match) => match[1]);
    expect(core).toEqual(['@panux-ui/core/field']);
    expect(source).not.toMatch(/\buse(State|Effect|Ref|Id|Context|Memo|Callback|LayoutEffect)\(/);
  });
});
