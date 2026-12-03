import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldFormContext,
  FieldLabel,
  FieldRoot,
  type FieldFormSeam,
} from './Field';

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

/** Parses server HTML the way a browser without JavaScript sees it. */
function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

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

// F1b-1 (carry-forward C1): the control's accessible name in the SERVER HTML for Field.Label asChild.
// No render-time fix is deterministic (the label is a sibling that can render after the control, and
// a streamed boundary renders on its own), so the documented behaviour is pinned instead: a real
// <label> child is named from the first byte, a non-label child is named only after hydration, and
// the way to name the control without JavaScript is aria-labelledby written by the consumer.
describe('Field.Label asChild: the control name in the server HTML', () => {
  it('asChild onto a real <label> names the control in the server HTML through for and id', () => {
    const container = serverDom(
      <FieldRoot>
        <FieldLabel asChild>
          <label>Display name</label>
        </FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    const input = container.querySelector('input')!;
    const label = container.querySelector('label')!;
    expect(label.getAttribute('for')).toBe(input.id);
    expect(input).not.toHaveAttribute('aria-labelledby');
  });

  it('asChild onto a span leaves the control without aria-labelledby in the server HTML (the documented gap)', () => {
    const container = serverDom(
      <FieldRoot>
        <FieldLabel asChild>
          <span>Display name</span>
        </FieldLabel>
        <FieldControl />
      </FieldRoot>,
    );
    const input = container.querySelector('input')!;
    expect(container.querySelector('label')).toBeNull();
    expect(input).not.toHaveAttribute('aria-labelledby');
    expect(input).not.toHaveAttribute('aria-label');
  });

  it('after hydration the span label names the control through aria-labelledby', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const tree = (
      <FieldRoot>
        <FieldLabel asChild>
          <span>Display name</span>
        </FieldLabel>
        <FieldControl />
      </FieldRoot>
    );
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(tree);
    await act(async () => {
      hydrateRoot(container, tree);
    });
    const input = container.querySelector('input')!;
    const span = container.querySelector('span')!;
    expect(input.getAttribute('aria-labelledby')).toBe(span.id);
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('a name the consumer writes (no Field.Label) is in the server HTML and still resolves to the text', () => {
    const container = serverDom(
      <FieldRoot>
        <span id="my-label">Display name</span>
        <FieldControl aria-labelledby="my-label" />
      </FieldRoot>,
    );
    const input = container.querySelector('input')!;
    expect(input.getAttribute('aria-labelledby')).toBe('my-label');
    expect(container.querySelector(`#${input.getAttribute('aria-labelledby')}`)?.textContent).toBe(
      'Display name',
    );
  });
});

// F1b-1: a message from a Form arrives through the handle, which exists only after hydration.
describe('Field inside a Form seam on the server', () => {
  it('registers nothing and asks the seam for nothing while rendering to a string', () => {
    const calls: string[] = [];
    const seam: FieldFormSeam = {
      announcementsSuppressed: false,
      formElement: () => {
        calls.push('formElement');
        return null;
      },
      notify: () => {
        calls.push('notify');
      },
      register: () => {
        calls.push('register');
        return () => {};
      },
    };
    const html = renderToString(
      <FieldFormContext.Provider value={seam}>
        <App />
      </FieldFormContext.Provider>,
    );
    expect(calls).toEqual([]);
    // No external message exists on the server: the error shows only what the field itself knows.
    expect(html).toContain('Bad');
  });
});
