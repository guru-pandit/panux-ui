import { act } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hydrateRoot } from 'react-dom/client';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../Field/Field';
import { Input } from '../Input/Input';
import { Form } from './Form';

afterEach(() => {
  vi.restoreAllMocks();
});

function OnActionApp() {
  return (
    <Form.Root onAction={() => {}} resetAfter={0}>
      <Field.Root required>
        <Field.Label>Email</Field.Label>
        <Input name="email" type="email" />
        <Field.Error />
      </Field.Root>
      <Form.Submit>Send</Form.Submit>
    </Form.Root>
  );
}

function ActionApp() {
  return (
    <Form.Root action="/subscribe">
      <Field.Root required>
        <Field.Label>Email</Field.Label>
        <Input name="email" type="email" />
      </Field.Root>
      <Form.Submit>Send</Form.Submit>
    </Form.Root>
  );
}

function serverDom(element: React.ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

describe('Form server render', () => {
  it('renders without a hooks, window or document error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderToString(<OnActionApp />);
    expect(error).not.toHaveBeenCalled();
  });

  it('the onAction arm renders noValidate, method post and data-state idle in the server HTML', () => {
    const form = serverDom(<OnActionApp />).querySelector('form')!;
    expect(form).toHaveAttribute('novalidate');
    expect(form).toHaveAttribute('method', 'post');
    expect(form).toHaveAttribute('data-state', 'idle');
    expect(form).not.toHaveAttribute('data-invalid');
    expect(form).not.toHaveAttribute('aria-busy');
  });

  it('the action arm has no noValidate in the server HTML, so the browser validates without JavaScript', () => {
    const dom = serverDom(<ActionApp />);
    const form = dom.querySelector('form')!;
    expect(form).not.toHaveAttribute('novalidate');
    expect(form).toHaveAttribute('action', '/subscribe');
    expect(dom.querySelector('input')).toHaveAttribute('required');
  });

  it('Form.Submit is a submit button in the server HTML with data-state idle and no status text', () => {
    const button = serverDom(<OnActionApp />).querySelector('button')!;
    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toHaveAttribute('data-state', 'idle');
    expect(button.textContent).toBe('Send');
  });

  it('adds nothing visual on the server: no class on the form, no style, no recipe', () => {
    const markup = renderToStaticMarkup(<Form.Root onAction={() => {}} />);
    expect(markup).toMatch(/^<form [^>]*data-state="idle"/);
    expect(markup).not.toMatch(/ (class|style)=/);
  });

  it('hydrates the onAction arm and the action arm without a hydration warning', async () => {
    for (const App of [OnActionApp, ActionApp]) {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const container = document.createElement('div');
      document.body.append(container);
      container.innerHTML = renderToString(<App />);
      await act(async () => {
        hydrateRoot(container, <App />);
      });
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
      container.remove();
    }
  });

  it('after hydration the action arm sets noValidate on the form', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<ActionApp />);
    expect(container.querySelector('form')!.noValidate).toBe(false);
    await act(async () => {
      hydrateRoot(container, <ActionApp />);
    });
    expect(container.querySelector('form')!.noValidate).toBe(true);
    container.remove();
  });
});

describe('Form source boundary', () => {
  it('opens with "use client" (Form.Submit reads the Form context) and has no stylesheet of its own', () => {
    const source = readFileSync(resolve(__dirname, 'Form.tsx'), 'utf8');
    expect(source.trimStart()).toMatch(/^['"]use client['"]/);
    expect(existsSync(resolve(__dirname, 'Form.css.ts'))).toBe(false);
  });
});
