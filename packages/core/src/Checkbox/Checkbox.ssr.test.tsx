import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldDescription, FieldLabel, FieldRoot } from '../Field/Field';
import { CheckboxFixture, CheckboxGroupFixture } from './toggleTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

/** Parses server HTML the way a browser without JavaScript sees it. */
function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

async function hydrate(element: ReactNode) {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const container = document.createElement('div');
  document.body.append(container);
  container.innerHTML = renderToString(element);
  await act(async () => {
    hydrateRoot(container, element);
  });
  return { container, errors };
}

describe('Checkbox in the server HTML', () => {
  it('renders the checked state, data-checked and the label for', () => {
    const dom = serverDom(<CheckboxFixture defaultChecked name="a" />);
    const input = dom.querySelector('input')!;
    expect(input.checked).toBe(true);
    expect(input).toHaveAttribute('data-checked', '');
    expect(dom.querySelector('label')).toHaveAttribute('for', input.id);
    expect(dom.querySelector('[data-testid="control"]')).toHaveAttribute('data-checked', '');
  });

  it('renders data-indeterminate and no data-checked for an indeterminate checkbox (the property is set after hydration)', () => {
    const dom = serverDom(<CheckboxFixture checked="indeterminate" onCheckedChange={() => {}} />);
    const input = dom.querySelector('input')!;
    expect(input).toHaveAttribute('data-indeterminate', '');
    expect(input).not.toHaveAttribute('data-checked');
    expect(input.checked).toBe(false);
  });

  it('renders the Field label for and the input id from the first byte', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Terms</FieldLabel>
        <FieldDescription>Help</FieldDescription>
        <CheckboxFixture withLabel={false} />
      </FieldRoot>,
    );
    expect(dom.querySelector('label')!.getAttribute('for')).toBe(dom.querySelector('input')!.id);
  });

  it('renders the group name from the Field label through aria-labelledby, and the checked items', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Toppings</FieldLabel>
        <CheckboxGroupFixture defaultValue={['b']} name="t" />
      </FieldRoot>,
    );
    const label = dom.querySelector('label')!;
    const group = dom.querySelector('[role="group"]')!;
    expect(group.getAttribute('aria-labelledby')).toBe(label.id);
    expect(group.id).toBeTruthy();
    expect(label.getAttribute('for')).toBe(group.id);
    expect((dom.querySelector('[data-testid="input-b"]') as HTMLInputElement).checked).toBe(true);
    expect(dom.querySelector('[data-testid="root-b"]')).toHaveAttribute('data-checked', '');
    expect(dom.querySelector('[data-testid="root-a"]')).not.toHaveAttribute('data-checked');
    expect(group).toHaveAttribute('data-orientation', 'vertical');
  });

  it('hydrates a checkbox without a hydration warning and sets the indeterminate property', async () => {
    const { container, errors } = await hydrate(
      <CheckboxFixture checked="indeterminate" onCheckedChange={() => {}} />,
    );
    expect((container.querySelector('input') as HTMLInputElement).indeterminate).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('hydrates a group in a Field without a warning and the label drops for once the group registers', async () => {
    const app = (
      <FieldRoot>
        <FieldLabel>Toppings</FieldLabel>
        <CheckboxGroupFixture defaultValue={['a']} name="t" />
      </FieldRoot>
    );
    const { container, errors } = await hydrate(app);
    const label = container.querySelector('label')!;
    expect(label).not.toHaveAttribute('for');
    expect(container.querySelector('[role="group"]')!.getAttribute('aria-labelledby')).toBe(
      label.id,
    );
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
