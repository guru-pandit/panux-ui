import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldDescription, FieldLabel, FieldRoot } from '../Field/Field';
import { SwitchFixture } from '../Checkbox/toggleTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

describe('Switch in the server HTML', () => {
  it('renders the on state, data-checked, data-state idle on every part and the label for', () => {
    const dom = serverDom(<SwitchFixture defaultChecked name="a" />);
    const input = dom.querySelector('input')!;
    expect(input.checked).toBe(true);
    expect(input).toHaveAttribute('role', 'switch');
    for (const id of ['root', 'input', 'control', 'thumb', 'label']) {
      expect(dom.querySelector(`[data-testid="${id}"]`)).toHaveAttribute('data-checked', '');
      expect(dom.querySelector(`[data-testid="${id}"]`)).toHaveAttribute('data-state', 'idle');
    }
    expect(dom.querySelector('label')).toHaveAttribute('for', input.id);
    expect(input).not.toHaveAttribute('aria-busy');
  });

  it('renders a controlled pending state with aria-busy', () => {
    const dom = serverDom(<SwitchFixture state="pending" />);
    expect(dom.querySelector('input')).toHaveAttribute('aria-busy', 'true');
    expect(dom.querySelector('[data-testid="root"]')).toHaveAttribute('data-state', 'pending');
  });

  it('renders the Field label for and the switch id from the first byte', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Notify</FieldLabel>
        <FieldDescription>Help</FieldDescription>
        <SwitchFixture withLabel={false} />
      </FieldRoot>,
    );
    expect(dom.querySelector('label')!.getAttribute('for')).toBe(dom.querySelector('input')!.id);
  });

  it('hydrates without a warning and without announcing', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = (
      <SwitchFixture defaultChecked pendingLabel="Saving" onAction={() => Promise.resolve()} />
    );
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(errors).not.toHaveBeenCalled();
    expect(document.querySelector('[data-panux-announcer]')).toBeNull();
    container.remove();
  });
});
