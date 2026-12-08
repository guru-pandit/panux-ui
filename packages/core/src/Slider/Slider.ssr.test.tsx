import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldLabel, FieldRoot } from '../Field/Field';
import { SliderFixture } from './sliderTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

function serverDom(element: ReactNode): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
}

describe('Slider in the server HTML', () => {
  it('renders the positions as inline variables on the Root, the Range and each Thumb', () => {
    const dom = serverDom(<SliderFixture defaultValue={[25, 75]} />);
    const root = dom.querySelector('[data-testid="root"]') as HTMLElement;
    expect(root.style.getPropertyValue('--panux-slider-position-0')).toBe('0.25');
    expect(root.style.getPropertyValue('--panux-slider-position-1')).toBe('0.75');
    const range = dom.querySelector('[data-testid="range"]') as HTMLElement;
    expect(range.style.getPropertyValue('--panux-slider-position-start')).toBe('0.25');
    expect(range.style.getPropertyValue('--panux-slider-position-end')).toBe('0.75');
    expect((dom.querySelector('[data-testid="thumb-0"]') as HTMLElement).style.getPropertyValue('--panux-slider-position')).toBe('0.25');
    expect((dom.querySelector('[data-testid="thumb-1"]') as HTMLElement).style.getPropertyValue('--panux-slider-position')).toBe('0.75');
  });

  it('renders each thumb with its own value and bounds, in order', () => {
    const dom = serverDom(<SliderFixture name="r" defaultValue={[20, 70]} step={5} minStepsBetweenThumbs={2} />);
    const inputs = [...dom.querySelectorAll('input[type="range"]')] as HTMLInputElement[];
    expect(inputs.map((input) => input.getAttribute('value'))).toEqual(['20', '70']);
    expect(inputs.map((input) => input.getAttribute('max'))).toEqual(['60', '100']);
    expect(inputs.map((input) => input.getAttribute('min'))).toEqual(['0', '30']);
    expect(inputs.map((input) => input.getAttribute('aria-valuemax'))).toEqual(['60', '100']);
    expect(inputs.map((input) => input.getAttribute('name'))).toEqual(['r', 'r']);
    expect(dom.querySelector('[data-testid="root"]')).toHaveAttribute('role', 'group');
  });

  it('renders the value text, the orientation and the state attributes', () => {
    const dom = serverDom(
      <SliderFixture defaultValue={[0.5]} max={1} step={0.01} formatOptions={{ style: 'percent' }} orientation="vertical" disabled invalid />,
    );
    const input = dom.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input).toHaveAttribute('aria-valuetext', '50%');
    expect(input).toHaveAttribute('aria-orientation', 'vertical');
    expect(input).toHaveAttribute('disabled');
    for (const attribute of ['data-disabled', 'data-invalid']) {
      expect(input).toHaveAttribute(attribute, '');
      expect(dom.querySelector('[data-testid="root"]')).toHaveAttribute(attribute, '');
    }
    expect(dom.querySelector('[data-testid="root"]')).toHaveAttribute('data-orientation', 'vertical');
  });

  it('renders the clamped defaultValue', () => {
    const dom = serverDom(<SliderFixture defaultValue={[250]} />);
    expect((dom.querySelector('input[type="range"]') as HTMLInputElement).getAttribute('value')).toBe('100');
  });

  it('is stable: the same props render the same HTML twice', () => {
    const element = <SliderFixture defaultValue={[10, 90]} name="r" />;
    expect(renderToString(element)).toBe(renderToString(element));
  });

  it('renders the Field label for and the thumb id from the first byte (one thumb)', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Volume</FieldLabel>
        <SliderFixture withName={false} defaultValue={[10]} />
      </FieldRoot>,
    );
    expect(dom.querySelector('label')!.getAttribute('for')).toBe(dom.querySelector('input[type="range"]')!.id);
  });

  it('renders the group labelledby the Field label from the first byte (a range)', () => {
    const dom = serverDom(
      <FieldRoot>
        <FieldLabel>Price</FieldLabel>
        <SliderFixture defaultValue={[10, 40]} />
      </FieldRoot>,
    );
    const root = dom.querySelector('[data-testid="root"]')!;
    expect(root.getAttribute('aria-labelledby')).toBe(dom.querySelector('label')!.id);
    expect(root.id).not.toBe('');
  });
});

describe('Slider hydration', () => {
  it('hydrates without a warning, one thumb and a range', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = (
      <>
        <SliderFixture name="a" defaultValue={[40]} getValueText={(value) => `${value} units`} />
        <SliderFixture name="b" defaultValue={[10, 90]} formatOptions={{ style: 'percent' }} />
      </>
    );
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('writes the client value text again after hydration when the server text differs (another ICU)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = <SliderFixture defaultValue={[1234]} max={5000} formatOptions={{ useGrouping: true }} />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app).replace('aria-valuetext="1,234"', 'aria-valuetext="1.234"');
    const input = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input.getAttribute('aria-valuetext')).toBe('1.234');
    await act(async () => {
      hydrateRoot(container, app);
    });
    expect(input.getAttribute('aria-valuetext')).toBe('1,234');
    expect(errors).not.toHaveBeenCalled();
    container.remove();
  });

  it('after hydration the slider is live: it takes a key and moves the position variable', async () => {
    const app = <SliderFixture defaultValue={[20]} />;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(app);
    await act(async () => {
      hydrateRoot(container, app);
    });
    const input = container.querySelector('input[type="range"]') as HTMLInputElement;
    act(() => input.focus());
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true, cancelable: true }));
    });
    expect(input.value).toBe('30');
    expect((container.querySelector('[data-testid="root"]') as HTMLElement).style.getPropertyValue('--panux-slider-position-0')).toBe('0.3');
    container.remove();
  });
});
