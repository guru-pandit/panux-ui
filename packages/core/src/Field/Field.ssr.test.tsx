import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldControl, FieldDescription, FieldError, FieldLabel, FieldRoot } from './Field';

function App() {
  return (
    <FieldRoot invalid>
      <FieldLabel>Email</FieldLabel>
      <FieldDescription>Help</FieldDescription>
      <FieldError>Bad</FieldError>
      <FieldControl />
    </FieldRoot>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Field server rendering gap (the documented layout-effect registration)', () => {
  it('the server HTML has the label for and the control id but no aria-describedby', () => {
    const html = renderToString(<App />);
    const container = document.createElement('div');
    container.innerHTML = html;
    const input = container.querySelector('input')!;
    const label = container.querySelector('label')!;
    expect(input.id).toBeTruthy();
    expect(label.getAttribute('for')).toBe(input.id);
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('data-invalid');
    // The error part itself is in the HTML (controlled invalid): only the reference is missing.
    expect(container.textContent).toContain('Bad');
  });

  it('hydration adds aria-describedby (description then error) and logs no hydration warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(<App />);
    expect(container.querySelector('input')).not.toHaveAttribute('aria-describedby');
    await act(async () => {
      hydrateRoot(container, <App />);
    });
    const input = container.querySelector('input')!;
    const description = container.querySelector('[id$="-description"]')!;
    const error = container.querySelector('[id$="-error"]')!;
    expect(input.getAttribute('aria-describedby')).toBe(`${description.id} ${error.id}`);
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
