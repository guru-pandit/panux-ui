import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldError, FieldLabel, FieldRoot } from './Field';
import { TestGroup } from './compositeTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

const App = () => (
  <FieldRoot>
    <FieldLabel>Choices</FieldLabel>
    <FieldError />
    <TestGroup />
  </FieldRoot>
);

describe('a composite control in the server HTML', () => {
  it('renders aria-labelledby with the label id at render time (renderToString)', () => {
    const html = renderToString(<App />);
    const container = serverDom(<App />);
    const label = container.querySelector('label')!;
    const group = container.querySelector('[data-testid="group"]')!;
    expect(label.id).toBeTruthy();
    expect(group.getAttribute('aria-labelledby')).toBe(label.id);
    expect(html).toContain(`aria-labelledby="${label.id}"`);
  });

  it('renders no dangling for: the label target exists in the HTML (the group carries the Field control id)', () => {
    const container = serverDom(<App />);
    const label = container.querySelector('label')!;
    const target = label.getAttribute('for');
    expect(target).toBeTruthy();
    expect(container.querySelector(`[id="${target}"]`)).toBe(
      container.querySelector('[data-testid="group"]'),
    );
  });

  it('a Field without a group still renders for to nothing it owns (the documented first-render default)', () => {
    const container = serverDom(
      <FieldRoot>
        <FieldLabel>Alone</FieldLabel>
      </FieldRoot>,
    );
    expect(container.querySelector('label')).toHaveAttribute('for');
  });

  it('hydrates without a warning and the label drops for once the group registers', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<App />);
    expect(container.querySelector('label')).toHaveAttribute('for');
    await act(async () => {
      hydrateRoot(container, <App />);
    });
    const label = container.querySelector('label')!;
    expect(label).not.toHaveAttribute('for');
    expect(container.querySelector('[data-testid="group"]')!.getAttribute('aria-labelledby')).toBe(
      label.id,
    );
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
