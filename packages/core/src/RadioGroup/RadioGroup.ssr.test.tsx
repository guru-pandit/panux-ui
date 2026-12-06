import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { RadioFixture } from '../Checkbox/toggleTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

describe('RadioGroup in the server HTML', () => {
  it('renders the selected radio, data-checked, the shared name and the label for', () => {
    const dom = serverDom(<RadioFixture aria-label="g" name="size" defaultValue="b" />);
    expect((dom.querySelector('[data-testid="input-b"]') as HTMLInputElement).checked).toBe(true);
    expect(dom.querySelector('[data-testid="item-b"]')).toHaveAttribute('data-checked', '');
    expect(dom.querySelector('[data-testid="item-a"]')).not.toHaveAttribute('data-checked');
    for (const name of ['a', 'b', 'c']) {
      expect((dom.querySelector(`[data-testid="input-${name}"]`) as HTMLInputElement).name).toBe(
        'size',
      );
    }
    expect(dom.querySelector('[data-testid="label-a"]')).toHaveAttribute(
      'for',
      dom.querySelector('[data-testid="input-a"]')!.id,
    );
    expect(dom.querySelector('[role="radiogroup"]')).toHaveAttribute(
      'data-orientation',
      'vertical',
    );
  });

  it('renders the generated name in the HTML, the same for every radio', () => {
    const dom = serverDom(<RadioFixture aria-label="g" />);
    const names = ['a', 'b', 'c'].map(
      (name) => (dom.querySelector(`[data-testid="input-${name}"]`) as HTMLInputElement).name,
    );
    expect(names[0]).not.toBe('');
    expect(new Set(names).size).toBe(1);
  });

  it('renders aria-labelledby with the Field label id at render time', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Size</FieldLabel>
        <RadioFixture name="size" />
      </FieldRoot>,
    );
    const label = dom.querySelector('label')!;
    const group = dom.querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute('aria-labelledby')).toBe(label.id);
    expect(label.getAttribute('for')).toBe(group.id);
  });

  it('hydrates with the same generated name and no hydration warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = <RadioFixture aria-label="g" defaultValue="a" />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    const before = (container.querySelector('[data-testid="input-a"]') as HTMLInputElement).name;
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect((container.querySelector('[data-testid="input-a"]') as HTMLInputElement).name).toBe(
      before,
    );
    expect((container.querySelector('[data-testid="input-b"]') as HTMLInputElement).name).toBe(
      before,
    );
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });
});
