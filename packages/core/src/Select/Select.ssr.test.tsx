import { act, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldDescription, FieldLabel, FieldRoot } from '../Field/Field';
import { SelectFixture } from './selectTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

const trigger = (dom: HTMLElement) => dom.querySelector('[role="combobox"]') as HTMLElement;
const nativeSelect = (dom: HTMLElement) => dom.querySelector('select[data-panux-select-native]') as HTMLSelectElement;

describe('Select in the server HTML', () => {
  it('renders the trigger with the combobox attributes and state', () => {
    const dom = serverDom(<SelectFixture />);
    expect(trigger(dom).tagName).toBe('BUTTON');
    expect(trigger(dom)).toHaveAttribute('type', 'button');
    expect(trigger(dom)).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger(dom)).toHaveAttribute('aria-expanded', 'false');
    expect(trigger(dom)).toHaveAttribute('data-state', 'closed');
    expect(trigger(dom)).toHaveAttribute('data-placeholder');
  });

  it('writes no ARIA id reference in the server HTML (aria-controls and aria-activedescendant come after mount)', () => {
    for (const element of [
      <SelectFixture key="a" />,
      <SelectFixture key="b" defaultValue="banana" defaultOpen name="f" />,
      <FieldRoot key="c">
        <FieldLabel>Fruit</FieldLabel>
        <FieldDescription>Help</FieldDescription>
        <SelectFixture withName={false} />
      </FieldRoot>,
    ]) {
      const html = renderToString(element);
      expect(html).not.toMatch(/aria-controls|aria-activedescendant|aria-owns|aria-labelledby/);
    }
  });

  it('renders no list: the content mounts after hydration', () => {
    const html = renderToString(<SelectFixture defaultOpen />);
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('role="option"');
    expect(html).not.toContain('data-testid="content"');
  });

  it('renders the placeholder while empty', () => {
    const dom = serverDom(<SelectFixture />);
    expect(dom.querySelector('[data-testid="value"]')).toHaveTextContent('Pick a fruit');
  });

  it('renders no item text server side for a chosen value, and Value children are the server-correct path', () => {
    const without = serverDom(<SelectFixture defaultValue="banana" />);
    expect(without.querySelector('[data-testid="value"]')!.textContent).toBe('');
    expect(without.querySelector('[data-testid="value"]')).not.toHaveAttribute('data-placeholder');
    const withChildren = serverDom(<SelectFixture defaultValue="banana" valueChildren="Banana" />);
    expect(withChildren.querySelector('[data-testid="value"]')).toHaveTextContent('Banana');
  });

  it('renders the hidden select with the empty option and the current value from the first byte', () => {
    const dom = serverDom(<SelectFixture name="fruit" defaultValue="banana" form="outside" autoComplete="country" required />);
    const select = nativeSelect(dom);
    expect(select).toHaveAttribute('name', 'fruit');
    expect(select).toHaveAttribute('form', 'outside');
    expect(select).toHaveAttribute('autocomplete', 'country');
    expect(select).toHaveAttribute('required');
    expect(select).toHaveAttribute('aria-hidden', 'true');
    expect(select).toHaveAttribute('tabindex', '-1');
    expect([...select.options].map((option) => option.value)).toEqual(['', 'banana']);
    expect(select.value).toBe('banana');
  });

  it('renders the hidden select with only the empty option when nothing is selected', () => {
    const select = nativeSelect(serverDom(<SelectFixture name="fruit" />));
    expect([...select.options].map((option) => option.value)).toEqual(['']);
    expect(select.value).toBe('');
  });

  it('renders the state attributes', () => {
    const dom = serverDom(<SelectFixture disabled required invalid readOnly />);
    for (const attribute of ['data-disabled', 'data-required', 'data-invalid', 'data-readonly']) {
      expect(trigger(dom)).toHaveAttribute(attribute, '');
    }
    expect(trigger(dom)).toBeDisabled();
    expect(trigger(dom)).toHaveAttribute('aria-readonly', 'true');
  });

  it('renders the Field label for and the trigger id from the first byte', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Fruit</FieldLabel>
        <SelectFixture withName={false} />
      </FieldRoot>,
    );
    expect(dom.querySelector('label')!.getAttribute('for')).toBe(trigger(dom).id);
    expect(trigger(dom).id).not.toBe('');
  });

  it('is stable: the same props render the same HTML twice', () => {
    const element = <SelectFixture name="f" defaultValue="date" />;
    expect(renderToString(element)).toBe(renderToString(element));
  });
});

describe.each([
  ['plain', (ui: ReactNode) => ui],
  ['StrictMode', (ui: ReactNode) => <StrictMode>{ui}</StrictMode>],
])('Select hydration (%s)', (_label, wrap) => {
  const roots: Array<{ unmount(): void; container: HTMLElement }> = [];
  afterEach(() => {
    act(() => {
      for (const { unmount, container } of roots.splice(0)) {
        unmount();
        container.remove();
      }
    });
  });

  async function hydrate(app: ReactNode) {
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, wrap(app));
    });
    roots.push({ unmount: () => root.unmount(), container });
    return container;
  }

  it('hydrates without a warning, with a value, a Field and Value children', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const app of [
      <SelectFixture key="a" name="f" defaultValue="banana" />,
      <SelectFixture key="b" name="f" defaultValue="banana" valueChildren="Banana" required />,
      <FieldRoot key="c" required>
        <FieldLabel>Fruit</FieldLabel>
        <SelectFixture withName={false} />
      </FieldRoot>,
      <SelectFixture key="d" defaultOpen />,
    ]) {
      await hydrate(app);
      act(() => {
        for (const { unmount, container } of roots.splice(0)) {
          unmount();
          container.remove();
        }
      });
    }
    expect(errors).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('after hydration the Value text appears, the content mounts and aria-controls is written', async () => {
    const container = await hydrate(<SelectFixture name="f" defaultValue="banana" />);
    const value = container.querySelector('[data-testid="value"]') as HTMLElement;
    expect(value).toHaveTextContent('Banana');
    expect(document.querySelector('[data-testid="content"]')).not.toBeNull();
    const button = container.querySelector('[role="combobox"]') as HTMLElement;
    expect(button.getAttribute('aria-controls')).toBe((document.querySelector('[role="listbox"]') as HTMLElement).id);
    // The hidden select mirrors every item.
    expect([...(container.querySelector('select') as HTMLSelectElement).options]).toHaveLength(7);
  });

  it('is live after hydration: the keyboard opens it and activedescendant is written', async () => {
    const container = await hydrate(<SelectFixture />);
    const button = container.querySelector('[role="combobox"]') as HTMLElement;
    act(() => button.focus());
    await act(async () => {
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button.getAttribute('aria-activedescendant')).toBe(screen.getByTestId('item-apple').id);
  });
});
