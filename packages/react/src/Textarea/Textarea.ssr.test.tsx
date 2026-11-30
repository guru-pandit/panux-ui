import { FieldDescription, FieldLabel, FieldRoot } from '@panux-ui/core/field';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Textarea } from './Textarea';
import { textareaRecipe } from './Textarea.css';

describe('Textarea server render', () => {
  it('renders a plain textarea without a hooks, window or document error, with its recipe classes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(<Textarea aria-label="Message" variant="subtle" rows={4} />);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<textarea [^>]*><\/textarea>$/);
    expect(markup).toContain('rows="4"');
    expect(markup).toContain('aria-label="Message"');
    expect(markup).toContain(`class="${textareaRecipe({ variant: 'subtle' })}"`);
  });

  it('renders the internal hook and the single-space placeholder fallback in the server markup', () => {
    const markup = renderToStaticMarkup(
      <Textarea aria-label="x" variant="subtle" size="lg" colorScheme="danger" radius="full" />,
    );
    expect(markup).toContain('data-panux-control="textarea subtle lg danger radius-full"');
    expect(markup).toContain('placeholder=" "');
    expect(renderToStaticMarkup(<Textarea aria-label="x" />)).toContain(
      'data-panux-control="textarea outline md accent radius-md"',
    );
    expect(renderToStaticMarkup(<Textarea aria-label="x" placeholder="" />)).toContain('placeholder=""');
    expect(renderToStaticMarkup(<Textarea aria-label="x" placeholder="Write here" />)).toContain(
      'placeholder="Write here"',
    );
    expect(renderToStaticMarkup(<Textarea aria-label="x" colorScheme="warning" />)).toContain(
      `class="${textareaRecipe({ colorScheme: 'warning' })}"`,
    );
  });

  it('renders the resize and autoGrow recipe classes on the server', () => {
    expect(renderToStaticMarkup(<Textarea aria-label="x" resize="both" autoGrow />)).toContain(
      `class="${textareaRecipe({ resize: 'both', autoGrow: true })}"`,
    );
    expect(renderToStaticMarkup(<Textarea aria-label="x" resize="none" />)).toContain(
      `class="${textareaRecipe({ resize: 'none' })}"`,
    );
  });

  it('renders native constraints, the state attributes and the default text on the server', () => {
    const markup = renderToStaticMarkup(
      <Textarea aria-label="x" required readOnly disabled invalid defaultValue="seed" />,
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
      '>seed</textarea>',
    ]) {
      expect(markup).toContain(attribute);
    }
  });

  it('renders inside a Field with the id, label and description wired on the server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <FieldRoot>
        <FieldLabel>Message</FieldLabel>
        <FieldDescription>Tell us more</FieldDescription>
        <Textarea />
      </FieldRoot>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    const id = /<textarea[^>]* id="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toContain(`for="${id}"`);
    // The description registers in an effect, so aria-describedby is added on the client after hydration, never on the server.
    expect(markup).toMatch(/<div id="[^"]+-description"/);
    expect(markup).not.toMatch(/<textarea[^>]* aria-describedby=/);
  });

  it('renders an asChild child on the server', () => {
    const markup = renderToStaticMarkup(
      <Textarea asChild aria-label="x">
        <textarea data-from-child="" />
      </Textarea>,
    );
    expect(markup).toContain('data-from-child=""');
    expect(markup).toContain(textareaRecipe().split(' ')[0]);
  });

  it('has no "use client" directive: it is a server-safe module', () => {
    const source = readFileSync(resolve(__dirname, 'Textarea.tsx'), 'utf8');
    expect(source).not.toMatch(/^\s*['"]use client['"]/m);
    expect(source).not.toMatch(/from 'react'.*\buse[A-Z]/s);
  });

  it('imports only @panux-ui/core/field from core, and no hook of its own', () => {
    const source = readFileSync(resolve(__dirname, 'Textarea.tsx'), 'utf8');
    const core = [...source.matchAll(/from '(@panux-ui\/core[^']*)'/g)].map((match) => match[1]);
    expect(core).toEqual(['@panux-ui/core/field']);
    expect(source).not.toMatch(/\buse(State|Effect|Ref|Id|Context|Memo|Callback|LayoutEffect)\(/);
  });
});
