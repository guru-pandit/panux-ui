import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldDescription, FieldLabel, FieldRoot } from '../Field/Field';
import { NumberInputFixture } from './numberInputTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

describe('NumberInput in the server HTML', () => {
  it('renders the formatted text, the spinbutton attributes and the hidden canonical input', () => {
    const dom = serverDom(<NumberInputFixture name="qty" defaultValue={1234.5} step={0.1} min={0} max={9999} />);
    const input = dom.querySelector('input[role="spinbutton"]') as HTMLInputElement;
    expect(input.getAttribute('value')).toBe('1,234.5');
    expect(input).toHaveAttribute('aria-valuenow', '1234.5');
    expect(input).toHaveAttribute('aria-valuemin', '0');
    expect(input).toHaveAttribute('aria-valuemax', '9999');
    expect(input).toHaveAttribute('aria-valuetext', '1,234.5');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).not.toHaveAttribute('name');
    const hidden = dom.querySelector('input[type="hidden"]') as HTMLInputElement;
    expect(hidden).toHaveAttribute('name', 'qty');
    expect(hidden.getAttribute('value')).toBe('1234.5');
  });

  it('the server text uses the fixed en-US default, not any ambient language', () => {
    const dom = serverDom(<NumberInputFixture defaultValue={1234.5} step={0.1} />);
    expect((dom.querySelector('input[role="spinbutton"]') as HTMLInputElement).getAttribute('value')).toBe('1,234.5');
  });

  it('is stable: the same props render the same HTML twice', () => {
    const element = <NumberInputFixture name="q" defaultValue={7} min={1} max={9} />;
    expect(renderToString(element)).toBe(renderToString(element));
  });

  it('renders the steppers named and not aria-hidden, out of the tab order and enabled', () => {
    const dom = serverDom(<NumberInputFixture defaultValue={5} max={10} />);
    for (const id of ['increment', 'decrement']) {
      const button = dom.querySelector(`[data-testid="${id}"]`)!;
      expect(button).not.toHaveAttribute('aria-hidden');
      expect(button).toHaveAttribute('aria-label', id === 'increment' ? 'Increase' : 'Decrease');
      expect(button).toHaveAttribute('tabindex', '-1');
      expect(button).not.toHaveAttribute('disabled');
      // The Input's own id is only known after it mounts: the server writes no aria-controls rather than one that could dangle.
      expect(button).not.toHaveAttribute('aria-controls');
    }
  });

  it('renders the Field label for and the input id from the first byte', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Quantity</FieldLabel>
        <FieldDescription>Help</FieldDescription>
        <NumberInputFixture withName={false} />
      </FieldRoot>,
    );
    expect(dom.querySelector('label')!.getAttribute('for')).toBe(
      dom.querySelector('input[role="spinbutton"]')!.id,
    );
  });

  it('renders the state attributes', () => {
    const dom = serverDom(<NumberInputFixture disabled required invalid />);
    const input = dom.querySelector('input[role="spinbutton"]')!;
    for (const attribute of ['data-disabled', 'data-required', 'data-invalid']) {
      expect(input).toHaveAttribute(attribute, '');
      expect(dom.querySelector('[data-testid="root"]')).toHaveAttribute(attribute, '');
    }
  });
});

describe('NumberInput hydration', () => {
  it('hydrates without a warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = <NumberInputFixture name="qty" defaultValue={1234.5} step={0.1} />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('formats the text again after hydration when the server text differs (another ICU)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = <NumberInputFixture name="qty" defaultValue={1234.5} step={0.1} />;
    const container = document.createElement('div');
    document.body.append(container);
    // The server wrote a different grouping, as an engine with other locale data could.
    container.innerHTML = renderToString(app).replaceAll('1,234.5', '1.234,5');
    const input = container.querySelector('input[role="spinbutton"]') as HTMLInputElement;
    // Not touched by script, so not dirty: React moves the value attribute to the client text and the value follows it.
    expect(input.value).toBe('1.234,5');
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(input.value).toBe('1,234.5');
    // The mismatch of the value attribute raises no hydration warning (suppressHydrationWarning).
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('after hydration the input is live: it steps and commits', async () => {
    const app = <NumberInputFixture defaultValue={2} />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    await act(async () => {
      hydrateRoot(container, app);
    });
    const input = container.querySelector('input[role="spinbutton"]') as HTMLInputElement;
    act(() => input.focus());
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    });
    expect(input.value).toBe('3');
    container.remove();
  });
});
