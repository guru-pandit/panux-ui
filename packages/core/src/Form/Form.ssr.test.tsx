import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormRoot } from './Form';
import { NamedField } from './formTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

function OnActionApp() {
  return (
    <FormRoot onAction={() => {}} resetAfter={0}>
      <NamedField name="email" required />
      <button type="submit">Send</button>
    </FormRoot>
  );
}

function ActionApp() {
  return (
    <FormRoot action="/subscribe">
      <NamedField name="email" required />
      <button type="submit">Send</button>
    </FormRoot>
  );
}

describe('Form server rendering', () => {
  it('the onAction arm renders noValidate, method post and data-state idle in the server HTML', () => {
    const form = serverDom(<OnActionApp />).querySelector('form')!;
    expect(form).toHaveAttribute('novalidate');
    expect(form).toHaveAttribute('method', 'post');
    expect(form).toHaveAttribute('data-state', 'idle');
    expect(form).not.toHaveAttribute('data-invalid');
    expect(form).not.toHaveAttribute('aria-busy');
  });

  it('the action arm has NO noValidate in the server HTML (without JavaScript the browser validates) and passes the action through', () => {
    const form = serverDom(<ActionApp />).querySelector('form')!;
    expect(form).not.toHaveAttribute('novalidate');
    expect(form).toHaveAttribute('action', '/subscribe');
    expect(form).toHaveAttribute('data-state', 'idle');
    expect(form.querySelector('input')).toHaveAttribute('required');
  });

  it('hydrates the onAction arm without a hydration warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<OnActionApp />);
    await act(async () => {
      hydrateRoot(container, <OnActionApp />);
    });
    expect(container.querySelector('form')!.noValidate).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('hydrates the action arm, then sets noValidate (after hydration only) with no hydration warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<ActionApp />);
    expect(container.querySelector('form')!.noValidate).toBe(false);
    await act(async () => {
      hydrateRoot(container, <ActionApp />);
    });
    expect(container.querySelector('form')!.noValidate).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
