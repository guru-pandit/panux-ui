import { act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hydrateRoot } from 'react-dom/client';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Fieldset } from './Fieldset';
import { fieldsetRecipe } from './Fieldset.css';

function App() {
  return (
    <Fieldset.Root invalid>
      <Fieldset.Legend>Group</Fieldset.Legend>
      <Fieldset.Description>Help</Fieldset.Description>
      <Fieldset.Error>Bad</Fieldset.Error>
    </Fieldset.Root>
  );
}

describe('Fieldset server render', () => {
  it('renders the parts with the recipe class, without a hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const markup = renderToString(
      <Fieldset.Root>
        <Fieldset.Legend>Group</Fieldset.Legend>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input />
        </Field.Root>
      </Fieldset.Root>,
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    expect(markup).toMatch(/^<fieldset /);
    expect(markup).toContain(fieldsetRecipe());
    expect(markup).toContain('<legend');
  });

  it('renders the group state attributes on the server, and the native disabled', () => {
    const markup = renderToStaticMarkup(
      <Fieldset.Root disabled invalid>
        <Fieldset.Legend>Group</Fieldset.Legend>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input />
        </Field.Root>
      </Fieldset.Root>,
    );
    expect(markup).toMatch(/<fieldset [^>]*data-disabled=""/);
    expect(markup).toMatch(/<fieldset [^>]*data-invalid=""/);
    expect(markup).toMatch(/<fieldset [^>]*disabled=""/);
    // the Field inside is already disabled in the server HTML
    expect(markup).toMatch(/<input [^>]*disabled=""/);
  });

  it('renders no error part while valid, and the error when invalid', () => {
    expect(
      renderToStaticMarkup(
        <Fieldset.Root>
          <Fieldset.Error>Bad</Fieldset.Error>
        </Fieldset.Root>,
      ),
    ).not.toContain('Bad');
    expect(renderToStaticMarkup(<App />)).toMatch(/<div [^>]*>Bad<\/div>/);
  });

  it('has no aria-describedby on the group on the server (a documented gap: the description and error register after hydration)', () => {
    const markup = renderToStaticMarkup(<App />);
    expect(markup).toContain('Help');
    expect(markup).not.toContain('aria-describedby');
    expect(markup).not.toContain('aria-invalid');
  });

  it('has no aria-labelledby on a native fieldset with a native legend on the server or after hydration', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<App />);
    expect(container.querySelector('fieldset')).not.toHaveAttribute('aria-labelledby');
    await act(async () => {
      hydrateRoot(container, <App />);
    });
    expect(container.querySelector('fieldset')).not.toHaveAttribute('aria-labelledby');
    container.remove();
  });

  it('hydration adds the aria-describedby (description then error) and logs no hydration warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<App />);
    expect(container.querySelector('fieldset')).not.toHaveAttribute('aria-describedby');
    await act(async () => {
      hydrateRoot(container, <App />);
    });
    const group = container.querySelector('fieldset')!;
    const description = container.querySelector('[id$="-description"]')!;
    const error = container.querySelector('[id$="-error"]')!;
    expect(group.getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    container.remove();
  });

  it('an asChild root and a non-legend legend get the aria-labelledby reference only after hydration (a documented gap)', async () => {
    const Tree = () => (
      <Fieldset.Root asChild>
        <section role="group">
          <Fieldset.Legend>Group</Fieldset.Legend>
        </section>
      </Fieldset.Root>
    );
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<Tree />);
    expect(container.querySelector('section')).not.toHaveAttribute('aria-labelledby');
    await act(async () => {
      hydrateRoot(container, <Tree />);
    });
    expect(container.querySelector('section')).toHaveAttribute(
      'aria-labelledby',
      container.querySelector('legend')!.id,
    );
    container.remove();
  });

  it('has no "use client" directive in any source file of the part', () => {
    for (const file of ['Fieldset.tsx', 'Fieldset.css.ts']) {
      const source = readFileSync(resolve(__dirname, file), 'utf8');
      expect(source.trimStart()).not.toMatch(/^['"]use client['"]/);
    }
  });
});
